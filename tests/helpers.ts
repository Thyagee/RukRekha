import { MeshWallet } from "@meshsdk/core";
import sharp from "sharp";
import { createAccount } from "@/lib/services/accounts";
import { savePhoto } from "@/lib/services/photos";
import { createChallenge, linkWallet } from "@/lib/services/wallets";
import { store } from "@/lib/store";
import type { Account } from "@/lib/types";

export const words = () => MeshWallet.brew(false, 256) as string[];
export const walletFrom = (mnemonic: string[]) => new MeshWallet({ networkId: 0, key: { type: "mnemonic", words: mnemonic } });

let n = 0;
export async function person(admin = false): Promise<Account> {
  const account = await createAccount({
    name: `Person ${++n}`, organisation: undefined, email: `p${n}-${Date.now()}@example.com`, password: "correct horse battery", intent: "plant",
  });
  if (!admin) return account;
  const next = { ...account, admin: true };
  await (await store()).transaction(async (tx) => tx.set("accounts", next));
  return next;
}

export async function link(account: Account, wallet: MeshWallet): Promise<Account> {
  const [stake] = await wallet.getRewardAddresses();
  const address = await wallet.getChangeAddress();
  const challenge = await createChallenge({ purpose: "link", stake, address, accountId: account.id });
  const signed = await wallet.signData(challenge.message, stake);
  await linkWallet(account, { challengeId: challenge.challengeId, ...signed });
  return (await (await store()).get("accounts", account.id))!;
}

export const jpeg = () => sharp({ create: { width: 40, height: 30, channels: 3, background: "#2f6b4f" } }).jpeg().toBuffer();

export async function plantingInput(account: Account, over: object = {}) {
  const photo = await savePhoto(account.id, await jpeg());
  return {
    species: "na" as const, quantity: 5, district: "Kandy" as const, lat: 7.2701, lng: 80.6012, plantedOn: "2026-12-01",
    photoId: photo.id, note: undefined, promise: true as const, ...over,
  };
}
