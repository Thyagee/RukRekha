import "server-only";
import { message, output, TxError, validity } from "@meshsdk/transaction";
import type { z } from "zod";
import { receivingAddress } from "../cardano/address";
import { chain, type Chain } from "../cardano/chain";
import { newId } from "../ids";
import { Problem } from "../problem";
import type { pledgeSchema } from "../schemas";
import { store } from "../store";
import type { Account, Pledge } from "../types";

const TTL_MS = 15 * 60_000;
/** Extra wait before an unseen payment is written off. */
const MARGIN_MS = 10 * 60_000;

export const pledgesBy = async (accountId: string) =>
  (await (await store()).list("pledges", { accountId })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** Confirmed pledges that still need trees in the ground. */
export const openPledges = async () =>
  (await (await store()).list("pledges", { state: "confirmed" })).filter((p) => p.matched < p.quantity);

/** Builds a test-ADA payment for the donor's own wallet to approve and sign. */
export async function startPledge(account: Account, input: z.output<typeof pledgeSchema>, using?: Chain) {
  if (!account.wallet) throw new Problem(400, "Link a wallet under Account first.");
  const db = await store();
  const program = await db.get("programs", input.programId);
  if (!program?.open) throw new Problem(409, "This programme is not taking pledges.");
  const changeAddress = receivingAddress(input.changeAddress, account.wallet);
  const c = using ?? (await chain());
  const lovelace = input.quantity * program.adaPerTree * 1_000_000;
  const expiresAt = new Date(Date.now() + TTL_MS);
  const id = newId();
  let built;
  try {
    built = await c.builder.build(
      [
        output({ address: c.treasury, value: { lovelace: BigInt(lovelace) } }),
        message({ text: ["RukRekha pledge", `${input.quantity} trees`, program.id, id] }),
        validity({ until: expiresAt }),
      ],
      { payer: { changeAddress, utxos: input.utxos } },
    );
  } catch (error) {
    if (TxError.is(error, "INSUFFICIENT_FUNDS")) {
      throw new Problem(400, `This wallet needs about ${lovelace / 1e6 + 2} test ADA for this pledge.`);
    }
    throw error;
  }
  const pledge: Pledge = {
    id,
    accountId: account.id,
    donorName: account.organisation || account.name,
    programId: program.id,
    programName: program.name,
    quantity: input.quantity,
    matched: 0,
    lovelace,
    wallet: account.wallet,
    state: "unsigned",
    unsignedTx: JSON.stringify(built),
    txHash: built.txHash,
    expiresAt: expiresAt.toISOString(),
    createdAt: new Date().toISOString(),
    network: c.network,
  };
  await db.transaction(async (tx) => tx.set("pledges", pledge));
  return { id, tx: built.tx, ada: lovelace / 1e6 };
}

/**
 * Takes only a signature from the browser. The transaction itself is the one
 * stored above, so the amount and the receiver cannot be swapped.
 */
export async function submitPledge(account: Account, id: string, witness: string, using?: Chain) {
  const db = await store();
  const pledge = await db.get("pledges", id);
  if (!pledge || pledge.accountId !== account.id) throw new Problem(404, "This pledge no longer exists.");
  if (pledge.state !== "unsigned" || !pledge.unsignedTx) return { state: pledge.state };
  const c = using ?? (await chain());
  const built = await c.builder.restore(JSON.parse(pledge.unsignedTx));
  try {
    await built.addWitnesses(witness);
  } catch {
    throw new Problem(400, "The wallet's signature could not be read.");
  }
  if (built.missing.length) throw new Problem(400, "The wallet did not sign the payment. Try again.");
  // Recorded before sending: a lost answer must never hide a payment.
  await db.transaction(async (tx) => {
    const fresh = await tx.get("pledges", id);
    if (fresh?.state === "unsigned") tx.set("pledges", { ...fresh, state: "sent" });
  });
  try {
    await built.submit();
  } catch (error) {
    if (TxError.is(error, "REJECTED")) {
      await db.transaction(async (tx) => {
        const fresh = await tx.get("pledges", id);
        if (fresh?.state === "sent") tx.set("pledges", { ...fresh, state: "expired", unsignedTx: undefined });
      });
      throw new Problem(409, "The network refused the payment. Nothing was sent. Start the pledge again.");
    }
    console.error("Pledge submission outcome unknown", id, error);
  }
  return { state: "sent" };
}

export async function refreshPledge(pledge: Pledge, using?: Chain): Promise<Pledge> {
  if (pledge.state !== "sent" || !pledge.txHash) return pledge;
  const seen = await (using ?? (await chain())).findTx(pledge.txHash);
  const lapsed = Date.now() > Date.parse(pledge.expiresAt) + MARGIN_MS;
  if (!seen && !lapsed) return pledge;
  return (await store()).transaction(async (tx) => {
    const fresh = await tx.get("pledges", pledge.id);
    if (!fresh || fresh.state !== "sent") return fresh ?? pledge;
    const program = await tx.get("programs", fresh.programId);
    const next: Pledge = { ...fresh, state: seen ? "confirmed" : "expired", unsignedTx: undefined };
    tx.set("pledges", next);
    if (seen && program) tx.set("programs", { ...program, pledged: program.pledged + fresh.quantity });
    return next;
  });
}
