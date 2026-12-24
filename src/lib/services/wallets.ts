import "server-only";
import { checkSignature } from "@meshsdk/core-cst";
import { receivingAddress, stakeAddress } from "../cardano/address";
import { siteUrl } from "../config";
import { newId } from "../ids";
import { Problem } from "../problem";
import { store } from "../store";
import type { Account, Challenge } from "../types";

const MINUTES = 5;

/**
 * A wallet is identified by its staking address, and the staking key signs. A
 * payment address alone would not do: anyone can build one that carries somebody
 * else's staking part.
 */
export async function createChallenge(o: { purpose: "signin" | "link"; stake: string; address?: string; accountId?: string }) {
  const stake = stakeAddress(o.stake);
  const address = o.purpose === "link" ? receivingAddress(o.address ?? "", stake) : undefined;
  const id = newId();
  const expiresAt = new Date(Date.now() + MINUTES * 60_000).toISOString();
  const message = [
    o.purpose === "link" ? "Link this wallet to my RukRekha account." : "Sign in to RukRekha with this wallet.",
    `Site: ${new URL(siteUrl()).host}`,
    `Wallet: ${stake}`,
    ...(address ? [`Send certificates to: ${address}`] : []),
    `Request: ${id}`,
    `Valid until: ${expiresAt}`,
    "This costs nothing and sends no transaction.",
  ].join("\n");
  const challenge: Challenge = { id, stake, address, accountId: o.accountId, purpose: o.purpose, message, expiresAt };
  await (await store()).transaction(async (tx) => tx.set("challenges", challenge));
  return { challengeId: id, message, messageHex: Buffer.from(message).toString("hex") };
}

/** Each challenge works once, whether or not the signature is right. */
async function redeem(purpose: Challenge["purpose"], signed: { challengeId: string; signature: string; key: string }, accountId?: string) {
  const challenge = await (await store()).transaction(async (tx) => {
    const found = await tx.get("challenges", signed.challengeId);
    if (found) tx.delete("challenges", found.id);
    return found;
  });
  if (!challenge || challenge.purpose !== purpose || challenge.accountId !== accountId || Date.parse(challenge.expiresAt) < Date.now()) {
    throw new Problem(400, "That wallet request has expired. Start again.");
  }
  let ok = false;
  try {
    ok = await checkSignature(Buffer.from(challenge.message).toString("hex"), { signature: signed.signature, key: signed.key }, challenge.stake);
  } catch {
    /* an unreadable signature is a wrong signature */
  }
  if (!ok) throw new Problem(401, "The wallet signature could not be verified.");
  return challenge;
}

export async function linkWallet(account: Account, signed: Parameters<typeof redeem>[1]) {
  const { stake, address } = await redeem("link", signed, account.id);
  await (await store()).transaction(async (tx) => {
    const [owner, fresh] = [await tx.get("wallets", stake), await tx.get("accounts", account.id)];
    if (!fresh) throw new Problem(404, "This account no longer exists.");
    if (owner && owner.accountId !== account.id) throw new Problem(409, "This wallet is already linked to another account.");
    if (fresh.wallet && fresh.wallet !== stake) tx.delete("wallets", fresh.wallet);
    tx.set("wallets", { id: stake, accountId: account.id });
    tx.set("accounts", { ...fresh, wallet: stake, receiveAddress: address });
  });
}

export async function unlinkWallet(account: Account) {
  await (await store()).transaction(async (tx) => {
    const fresh = await tx.get("accounts", account.id);
    if (!fresh?.wallet) return;
    tx.delete("wallets", fresh.wallet);
    tx.set("accounts", { ...fresh, wallet: undefined, receiveAddress: undefined });
  });
}

export async function accountForWallet(signed: Parameters<typeof redeem>[1]): Promise<Account> {
  const { stake } = await redeem("signin", signed);
  const db = await store();
  const index = await db.get("wallets", stake);
  const account = index ? await db.get("accounts", index.accountId) : null;
  if (!account) throw new Problem(404, "No account uses this wallet yet. Sign in with your email, then link it under Account.");
  return account;
}
