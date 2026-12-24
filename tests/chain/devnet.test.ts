/**
 * The full journey against a real Cardano node.
 * Start it first: docker compose -f devnet/compose.yml up -d
 */
import { MeshWallet, YaciProvider } from "@meshsdk/core";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, expect, it } from "vitest";

const words = () => MeshWallet.brew(false, 256) as string[];
Object.assign(process.env, {
  DATA_BACKEND: "local",
  LOCAL_DATA_DIR: mkdtempSync(join(tmpdir(), "rukrekha-chain-")),
  SESSION_SECRET: "test-only-session-secret-0123456789abcdef",
  SITE_URL: "https://rukrekha.test",
  CARDANO_NETWORK: "devnet",
  VERIFIER_MNEMONIC: words().join(" "),
});

const { chain } = await import("@/lib/cardano/chain");
const { hashRecord, toRecord } = await import("@/lib/record");
const { issueCertificate, readOnChain, refreshCertificate } = await import("@/lib/services/certificates");
const { reviewPlanting, submitPlanting } = await import("@/lib/services/plantings");
const { refreshPledge, startPledge, submitPledge } = await import("@/lib/services/pledges");
const { createProgram } = await import("@/lib/services/programs");
const { store } = await import("@/lib/store");
const { link, person, plantingInput } = await import("../helpers");

const provider = new YaciProvider("http://localhost:8080/api/v1");

async function topUp(address: string, adaAmount: number) {
  const res = await fetch("http://localhost:10000/local-cluster/api/addresses/topup", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address, adaAmount }),
  });
  if (!res.ok) throw new Error(`Top-up failed: ${res.status} ${await res.text()}`);
}

async function until<T>(what: string, look: () => Promise<T | false | null | undefined>, seconds = 40): Promise<T> {
  let last: unknown;
  for (let i = 0; i < seconds; i++) {
    const found = await look().catch((error) => void (last = error));
    if (found) return found;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Gave up waiting for ${what}`, { cause: last });
}

const funded = (address: string) => until(`funds at ${address}`, async () => (await provider.fetchAddressUTxOs(address)).length > 0);

beforeAll(async () => {
  const c = await until("the node to start", () => chain(), 100);
  await until("the first top-up", () => topUp(c.address, 500).then(() => true));
  await funded(c.address);
});

it("takes a pledge, checks a planting and certifies it on a real node", async () => {
  const c = await chain();
  const db = await store();
  const wallet = new MeshWallet({ networkId: 0, key: { type: "mnemonic", words: words() }, fetcher: provider });
  const donor = await link(await person(), wallet);
  await topUp(donor.receiveAddress!, 100);
  await funded(donor.receiveAddress!);

  const program = await createProgram({ name: "Devnet hills", summary: "x", district: "Kandy", lat: 7.27, lng: 80.6, species: ["na"], goal: 10, adaPerTree: 4 });
  const pledge = await startPledge(donor, { programId: program.id, quantity: 5, changeAddress: donor.receiveAddress!, utxos: await wallet.getUtxosHex() });
  await submitPledge(donor, pledge.id, await wallet.signTx(pledge.tx, true, false));
  await until("the pledge payment", async () => (await refreshPledge((await db.get("pledges", pledge.id))!)).state === "confirmed");

  const [planter, reviewer] = [await person(), await person(true)];
  const planting = await submitPlanting(planter, await plantingInput(planter, { pledgeId: pledge.id }));
  await reviewPlanting(reviewer, planting.id, { decision: "approve", note: undefined });
  const sent = await issueCertificate(planting.id);
  expect(sent, sent.problem).toMatchObject({ state: "sent", network: "devnet" });

  const confirmed = await until("the certificate", async () => {
    const cert = await refreshCertificate((await db.get("plantings", planting.id))!);
    return cert?.state === "confirmed" && cert;
  });
  const unit = confirmed.policyId! + confirmed.assetName!;
  const held = (await provider.fetchAddressUTxOs(donor.receiveAddress!)).flatMap((u) => u.output.amount).filter((a) => a.unit === unit);
  expect(held).toEqual([{ unit, quantity: "1" }]);

  const facts = await until("the indexed metadata", async () => {
    const seen = await readOnChain(confirmed);
    return seen?.recordHash && seen.quantity ? seen : null;
  });
  expect(facts.quantity).toBe("1");
  expect(facts.recordHash).toBe(hashRecord(toRecord((await db.get("plantings", planting.id))!)));
  console.log("certified", planting.id, "in", confirmed.txHash, facts, "treasury", c.treasury.slice(0, 20));
});
