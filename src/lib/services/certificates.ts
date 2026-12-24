import "server-only";
import { TxError } from "@meshsdk/transaction";
import { buildCertificate } from "../cardano/certificate";
import { chain, type Chain } from "../cardano/chain";
import { siteUrl } from "../config";
import { Problem } from "../problem";
import { hashRecord, toRecord } from "../record";
import { store } from "../store";
import type { Certificate, Planting } from "../types";

const LOCK = "minter";
/** Extra wait before an unseen transaction is written off. */
const MARGIN_MS = 10 * 60_000;

/** The pledge's donor receives the certificate, otherwise the planter does. */
export async function recipientOf(planting: Planting): Promise<string | null> {
  const db = await store();
  const pledge = planting.pledgeId ? await db.get("pledges", planting.pledgeId) : null;
  const owner = pledge?.accountId ?? planting.planterId;
  return (owner && (await db.get("accounts", owner))?.receiveAddress) || null;
}

/**
 * Issues one certificate. All mints share the verifier's wallet, so they run
 * strictly one after another: the next waits until the last one is in a block or
 * can no longer land. That also rules out issuing twice for one planting.
 */
export async function issueCertificate(code: string, using?: Chain): Promise<Certificate> {
  const db = await store();
  const c = using ?? (await chain());
  const before = await db.get("plantings", code);
  if (!before || before.status !== "approved") throw new Problem(409, "Approve the planting first.");
  const recipient = await recipientOf(before);
  if (!recipient) throw new Problem(409, "The person this certificate belongs to has not linked a wallet yet.");
  if (before.certificate?.state === "sent" || before.certificate?.state === "issuing") await refreshCertificate(before, c);

  const lock = await db.get("locks", LOCK);
  const lastLanded = lock?.txHash ? Boolean(await c.findTx(lock.txHash)) : false;
  const attemptAt = new Date().toISOString();
  const recordHash = hashRecord(toRecord(before));
  const claim: Certificate = { state: "issuing", recordHash, recipient, attemptAt, network: c.network };
  await db.transaction(async (tx) => {
    const [held, fresh] = [await tx.get("locks", LOCK), await tx.get("plantings", code)];
    if (!fresh || (fresh.certificate && fresh.certificate.state !== "failed")) {
      throw new Problem(409, "A certificate for this planting already exists or is on its way.");
    }
    const busy = held && Date.parse(held.until) > Date.now() && !(lastLanded && held.txHash === lock?.txHash);
    if (busy) throw new Problem(409, "The previous certificate is still confirming. Try again in a minute.");
    tx.set("locks", { id: LOCK, until: new Date(Date.now() + 90_000).toISOString() });
    tx.set("plantings", { ...fresh, certificate: claim });
  });

  const save = (certificate: Certificate, lockUntil: string) =>
    db.transaction(async (tx) => {
      const fresh = await tx.get("plantings", code);
      if (fresh?.certificate?.attemptAt !== attemptAt) throw new Error("Another attempt took over this certificate");
      tx.set("plantings", { ...fresh, certificate });
      tx.set("locks", { id: LOCK, until: lockUntil, txHash: certificate.state === "sent" ? certificate.txHash : undefined });
      return certificate;
    });
  const fail = (problem: string) => save({ ...claim, state: "failed", problem }, attemptAt);

  let tx: Awaited<ReturnType<typeof buildCertificate>>;
  try {
    tx = await buildCertificate(c, toRecord(before), recipient, siteUrl());
  } catch (error) {
    console.error("Certificate build failed", code, error);
    const empty = TxError.is(error, "INSUFFICIENT_FUNDS") || (error instanceof Error && /no plain ADA/.test(error.message));
    return fail(empty ? "The verifier wallet needs more test ADA." : "The transaction could not be built.");
  }
  const { txHash, policyId, assetName, expiresAt } = tx;
  // Recorded before sending: a lost answer must never lead to a second mint.
  const sent = await save({ ...claim, state: "sent", txHash, policyId, assetName, expiresAt }, new Date(Date.parse(expiresAt) + MARGIN_MS).toISOString());
  try {
    await tx.built.submit();
  } catch (error) {
    if (TxError.is(error, "REJECTED")) {
      console.error("Certificate rejected", code, error);
      return fail("The network refused the transaction.");
    }
    console.error("Certificate submission outcome unknown", code, error);
  }
  return sent;
}

/** Looks a sent certificate up on the chain and stores what it finds. */
export async function refreshCertificate(planting: Planting, using?: Chain): Promise<Certificate | undefined> {
  const cert = planting.certificate;
  if (!cert || cert.state === "confirmed" || cert.state === "failed") return cert;
  let next: Certificate;
  if (cert.state === "issuing") {
    // The server stopped before anything was sent.
    if (Date.now() < Date.parse(cert.attemptAt) + 90_000) return cert;
    next = { ...cert, state: "failed", problem: "The attempt was interrupted before anything was sent." };
  } else {
    const seen = await (using ?? (await chain())).findTx(cert.txHash!);
    if (seen?.valid) next = { ...cert, state: "confirmed", confirmedAt: seen.at };
    else if (seen) next = { ...cert, state: "failed", problem: "The contract refused the transaction." };
    else if (Date.now() > Date.parse(cert.expiresAt!) + MARGIN_MS) next = { ...cert, state: "failed", problem: "The transaction never reached a block." };
    else return cert;
  }
  return (await store()).transaction(async (tx) => {
    const fresh = await tx.get("plantings", planting.id);
    if (!fresh?.certificate || fresh.certificate.attemptAt !== cert.attemptAt || fresh.certificate.state !== cert.state) return fresh?.certificate;
    tx.set("plantings", { ...fresh, certificate: next });
    return next;
  });
}

/** What the chain itself says about a certificate, for the public check. */
export async function readOnChain(cert: Certificate): Promise<{ recordHash: string | null; quantity: string | null } | null> {
  if (!cert.txHash || !cert.policyId || !cert.assetName) return null;
  const c = await chain();
  if (cert.network !== c.network) return null;
  const get = (path: string) => (c.provider as unknown as { get(p: string): Promise<unknown> }).get(path);
  const [labels, asset] = await Promise.all([
    get(`txs/${cert.txHash}/metadata`) as Promise<{ label: string; json_metadata: unknown }[]>,
    get(`assets/${cert.policyId}${cert.assetName}`) as Promise<{ quantity?: string | number }>,
  ]);
  const entry = labels.find((l) => String(l.label) === "721")?.json_metadata;
  return { recordHash: findRecordHash(entry), quantity: asset.quantity === undefined ? null : String(asset.quantity) };
}

/** Indexers print the byte keys around it differently, the field itself not. */
function findRecordHash(node: unknown): string | null {
  if (typeof node === "string") {
    try {
      return findRecordHash(JSON.parse(node));
    } catch {
      return null;
    }
  }
  if (!node || typeof node !== "object") return null;
  for (const [key, value] of Object.entries(node)) {
    if (key === "recordHash" && typeof value === "string") return value;
    const inner = typeof value === "object" ? findRecordHash(value) : null;
    if (inner) return inner;
  }
  return null;
}
