import "server-only";
import type { z } from "zod";
import { checkPassword, hashPassword } from "../auth/password";
import { env } from "../config";
import { newId } from "../ids";
import { Problem } from "../problem";
import type { accountSchema, signupSchema } from "../schemas";
import { store } from "../store";
import { deletePhoto } from "./photos";
import type { Account } from "../types";

async function checkRecaptcha(token: string | undefined) {
  const secret = env().RECAPTCHA_SECRET_KEY;
  if (!secret) return;
  const answer = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token ?? "" }),
    signal: AbortSignal.timeout(8000),
  });
  const { success } = (await answer.json()) as { success: boolean };
  if (!success) throw new Problem(400, "Tick the box that says you are not a robot.", "recaptcha");
}

export async function createAccount(input: z.output<typeof signupSchema>): Promise<Account> {
  await checkRecaptcha(input.recaptcha);
  const account: Account = {
    id: newId(),
    email: input.email,
    name: input.name,
    organisation: input.organisation,
    intent: input.intent,
    admin: false,
    passwordHash: await hashPassword(input.password),
    sessionVersion: 1,
    createdAt: new Date().toISOString(),
  };
  await (await store()).transaction(async (tx) => {
    if (await tx.get("emails", input.email)) {
      throw new Problem(409, "An account with this email already exists. Sign in instead.", "email");
    }
    tx.set("emails", { id: input.email, accountId: account.id });
    tx.set("accounts", account);
  });
  return account;
}

export async function checkLogin(email: string, password: string): Promise<Account> {
  const db = await store();
  const index = await db.get("emails", email);
  const account = index ? await db.get("accounts", index.accountId) : null;
  const ok = await checkPassword(password, account?.passwordHash);
  if (!account || !ok) throw new Problem(401, "That email and password do not match.", "password");
  return account;
}

export async function updateAccount(account: Account, input: z.output<typeof accountSchema>): Promise<Account> {
  let passwordHash: string | undefined;
  if (input.newPassword) {
    if (!(await checkPassword(input.currentPassword!, account.passwordHash))) {
      throw new Problem(400, "The current password is not right.", "currentPassword");
    }
    passwordHash = await hashPassword(input.newPassword);
  }
  return (await store()).transaction(async (tx) => {
    const fresh = await tx.get("accounts", account.id);
    if (!fresh) throw new Problem(404, "This account no longer exists.");
    const next: Account = {
      ...fresh,
      name: input.name ?? fresh.name,
      organisation: input.organisation === undefined ? fresh.organisation : input.organisation || undefined,
      ...(passwordHash && { passwordHash, sessionVersion: fresh.sessionVersion + 1 }),
    };
    tx.set("accounts", next);
    return next;
  });
}

/**
 * Removes the person. Approved plantings stay as public records without a name;
 * everything that was never approved goes too.
 */
export async function deleteAccount(account: Account, password: string) {
  if (!(await checkPassword(password, account.passwordHash))) {
    throw new Problem(400, "The password is not right.", "password");
  }
  const db = await store();
  const publicPhotos = new Set<string | undefined>();
  if ((await db.list("pledges", { accountId: account.id })).some((p) => p.state === "sent")) {
    throw new Problem(409, "A pledge payment is still confirming. Try again in a few minutes.");
  }
  for (const p of await db.list("plantings", { planterId: account.id })) {
    await db.transaction(async (tx) => {
      const fresh = await tx.get("plantings", p.id);
      if (!fresh) return;
      const pledge = fresh.status === "submitted" && fresh.pledgeId ? await tx.get("pledges", fresh.pledgeId) : null;
      if (fresh.status === "approved") {
        publicPhotos.add(fresh.photoId);
        tx.set("plantings", { ...fresh, planterId: null, planterName: "Former member", note: undefined });
      } else {
        tx.delete("plantings", fresh.id);
        if (pledge) tx.set("pledges", { ...pledge, matched: pledge.matched - fresh.quantity });
      }
    });
  }
  for (const c of await db.list("checkins", { accountId: account.id })) {
    publicPhotos.add(c.photoId);
    await db.transaction(async (tx) => tx.set("checkins", { ...c, accountId: null, note: undefined }));
  }
  for (const p of await db.list("pledges", { accountId: account.id })) {
    await db.transaction(async (tx) => {
      const fresh = await tx.get("pledges", p.id);
      if (fresh) tx.set("pledges", { ...fresh, donorName: "Former member" });
    });
  }
  for (const photo of await db.list("photos", { ownerId: account.id })) {
    if (!publicPhotos.has(photo.id)) await deletePhoto(photo.id);
  }
  await db.transaction(async (tx) => {
    const fresh = await tx.get("accounts", account.id);
    tx.delete("accounts", account.id);
    tx.delete("emails", account.email);
    if (fresh?.wallet) tx.delete("wallets", fresh.wallet);
  });
}
