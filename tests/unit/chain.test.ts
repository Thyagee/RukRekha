import { MeshWallet, mConStr0, mConStr1 } from "@meshsdk/core";
import { guard, mint, output, spend, TxBuilder } from "@meshsdk/transaction";
import { TxEmulator } from "@meshsdk/tx-emulator";
import { beforeAll, describe, expect, it } from "vitest";
import { certificateName, certificatePolicy } from "@/lib/cardano/certificate";
import { createChain, type Chain } from "@/lib/cardano/chain";
import { hashRecord, toRecord } from "@/lib/record";
import { issueCertificate, refreshCertificate } from "@/lib/services/certificates";
import { reviewPlanting, submitPlanting } from "@/lib/services/plantings";
import { refreshPledge, startPledge, submitPledge } from "@/lib/services/pledges";
import { createProgram } from "@/lib/services/programs";
import { store } from "@/lib/store";
import type { Account } from "@/lib/types";
import { link, person, plantingInput, walletFrom, words } from "../helpers";

let emulator: TxEmulator;
let chain: Chain;
let reviewer: Account;
const lookups = {
  findTx: async (hash: string) => {
    const info = await emulator.fetchTxInfo(hash).catch(() => null);
    return info && { at: new Date(emulator.time).toISOString(), valid: true };
  },
  supplyOf: async () => null,
  metadataOf: async () => [],
};

beforeAll(async () => {
  emulator = await TxEmulator.create({ validator: "scalus", network: "preprod" });
  chain = await createChain({
    network: "preprod",
    builderNetwork: "preprod",
    provider: emulator as never,
    mnemonic: words().join(" "),
    lookups,
  });
  for (let i = 0; i < 3; i++) emulator.fund(chain.address, { lovelace: 100_000_000n });
  reviewer = await person(true);
});

async function approved(planter: Account, over: object = {}) {
  const p = await submitPlanting(planter, await plantingInput(planter, over));
  return reviewPlanting(reviewer, p.id, { decision: "approve", note: undefined });
}

const holds = async (address: string, unit: string) =>
  (await emulator.fetchAddressUTxOs(address)).flatMap((u) => u.output.amount).filter((a) => a.unit === unit).reduce((n, a) => n + Number(a.quantity), 0);

describe("certificates", () => {
  it("mints exactly one to the planter's wallet, bound to the record", async () => {
    const planter = await link(await person(), walletFrom(words()));
    const planting = await approved(planter);
    const cert = await issueCertificate(planting.id, chain);
    expect(cert).toMatchObject({ state: "sent", recipient: planter.receiveAddress, recordHash: hashRecord(toRecord(planting)) });
    expect(await holds(planter.receiveAddress!, cert.policyId! + cert.assetName!)).toBe(1);
    const stored = (await (await store()).get("plantings", planting.id))!;
    expect(await refreshCertificate(stored, chain)).toMatchObject({ state: "confirmed" });
    await expect(issueCertificate(planting.id, chain)).rejects.toMatchObject({ status: 409 });
  });

  it("issues only one when two reviewers press at the same time", async () => {
    const planting = await approved(await link(await person(), walletFrom(words())));
    const results = await Promise.allSettled([issueCertificate(planting.id, chain), issueCertificate(planting.id, chain)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("waits for a wallet and for approval", async () => {
    const planter = await person();
    const planting = await approved(planter);
    await expect(issueCertificate(planting.id, chain)).rejects.toMatchObject({ status: 409 });
    const waiting = await submitPlanting(planter, await plantingInput(planter));
    await expect(issueCertificate(waiting.id, chain)).rejects.toMatchObject({ status: 409 });
  });

  it("says so when the verifier wallet is empty, and can be retried", async () => {
    const poor = await createChain({ network: "preprod", builderNetwork: "preprod", provider: emulator as never, mnemonic: words().join(" "), lookups });
    const planting = await approved(await link(await person(), walletFrom(words())));
    expect(await issueCertificate(planting.id, poor)).toMatchObject({ state: "failed", problem: expect.stringContaining("test ADA") });
    expect(await issueCertificate(planting.id, chain)).toMatchObject({ state: "sent" });
  });
});

describe("the contract, when someone goes around the website", () => {
  const record = "02".repeat(32);

  async function forge(over: { quantity?: bigint; name?: string; verifierSigns?: boolean }) {
    const thief = walletFrom(words());
    const address = await thief.getChangeAddress();
    for (let i = 0; i < 2; i++) emulator.fund(address, { lovelace: 50_000_000n });
    const { code, policyId } = certificatePolicy(chain.keyHash);
    const [seed] = await emulator.fetchAddressUTxOs(address);
    const name = over.name ?? certificateName(seed.input, record);
    const quantity = over.quantity ?? 1n;
    return new TxBuilder({ network: "preprod", provider: emulator as never }).build(
      [
        spend.pubKey({ utxo: seed }),
        mint.plutus({
          script: { code, version: "V3" },
          redeemer: { data: mConStr0([mConStr0([seed.input.txHash, seed.input.outputIndex]), record]) },
          assets: { [name]: quantity },
          label: "forged",
        }),
        output({ address, value: { lovelace: 3_000_000n, [policyId + name]: quantity } }),
        ...(over.verifierSigns ? [guard.pubKey({ keyHash: chain.keyHash })] : []),
      ],
      { payer: thief },
    );
  }

  it("refuses a mint the verifier did not sign", () => expect(forge({})).rejects.toMatchObject({ code: "EVALUATION_FAILED" }));
  it("refuses extra copies", () => expect(forge({ quantity: 2n, verifierSigns: true })).rejects.toMatchObject({ code: "EVALUATION_FAILED" }));
  it("refuses a chosen name", () => expect(forge({ name: "ab".repeat(32), verifierSigns: true })).rejects.toMatchObject({ code: "EVALUATION_FAILED" }));
  it("accepts the same transaction once it follows the rules", async () => {
    expect((await forge({ verifierSigns: true })).missing.length).toBeGreaterThan(0);
  });

  it("lets a holder retire a certificate alone", async () => {
    const holder = walletFrom(words());
    const planter = await link(await person(), holder);
    emulator.fund(planter.receiveAddress!, { lovelace: 50_000_000n });
    const cert = await issueCertificate((await approved(planter)).id, chain);
    const built = await new TxBuilder({ network: "preprod", provider: emulator as never }).build(
      mint.plutus({ script: { code: certificatePolicy(chain.keyHash).code, version: "V3" }, redeemer: { data: mConStr1([]) }, assets: { [cert.assetName!]: -1n } }),
      { payer: holder },
    );
    await built.sign();
    await built.submit();
    expect(await holds(planter.receiveAddress!, cert.policyId! + cert.assetName!)).toBe(0);
  });
});

describe("pledges", () => {
  it("pays the treasury, then lets a planter fulfil it and sends the donor the certificate", async () => {
    const wallet = new MeshWallet({ networkId: 0, key: { type: "mnemonic", words: words() }, fetcher: emulator as never });
    const donor = await link(await person(), wallet);
    emulator.fund(donor.receiveAddress!, { lovelace: 60_000_000n });
    const program = await createProgram({ name: "Test hills", summary: "x", district: "Kandy", lat: 7.27, lng: 80.6, species: ["na"], goal: 10, adaPerTree: 4 });
    const input = { programId: program.id, quantity: 5, changeAddress: donor.receiveAddress!, utxos: await wallet.getUtxosHex() };
    const { id, tx, ada } = await startPledge(donor, input, chain);
    expect(ada).toBe(20);

    await expect(submitPledge(donor, id, "a0", chain)).rejects.toMatchObject({ status: 400 });
    await expect(submitPledge(await person(), id, "a0", chain)).rejects.toMatchObject({ status: 404 });

    const before = (await emulator.fetchAddressUTxOs(chain.treasury)).length;
    expect(await submitPledge(donor, id, await wallet.signTx(tx, true, false), chain)).toEqual({ state: "sent" });
    expect((await emulator.fetchAddressUTxOs(chain.treasury)).length).toBe(before + 1);
    const db = await store();
    expect(await refreshPledge((await db.get("pledges", id))!, chain)).toMatchObject({ state: "confirmed" });
    expect(await db.get("programs", program.id)).toMatchObject({ pledged: 5 });

    const planter = await person();
    await expect(plantingInput(planter, { pledgeId: id, quantity: 6 }).then((i) => submitPlanting(planter, i))).rejects.toMatchObject({ field: "quantity" });
    const planting = await approved(planter, { pledgeId: id, quantity: 5 });
    expect(await db.get("pledges", id)).toMatchObject({ matched: 5 });
    expect((await issueCertificate(planting.id, chain)).recipient).toBe(donor.receiveAddress);
  });
});

