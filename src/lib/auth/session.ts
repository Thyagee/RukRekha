import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { env, features, siteUrl } from "../config";
import { store } from "../store";
import type { Account } from "../types";

const COOKIE = "rr_session";
const DAYS = 7;

const key = () => new TextEncoder().encode(env().SESSION_SECRET);

export async function signIn(account: Account) {
  const token = await new SignJWT({ v: account.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(account.id)
    .setIssuedAt()
    .setExpirationTime(`${DAYS}d`)
    .sign(key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: siteUrl().startsWith("https:"),
    path: "/",
    maxAge: DAYS * 86400,
  });
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in account, read fresh so a revoked session stops at once. */
export const currentAccount = cache(async (): Promise<Account | null> => {
  if (!features().accounts) return null;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  let id: string | undefined;
  let version: unknown;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    id = payload.sub;
    version = payload.v;
  } catch {
    return null;
  }
  const account = id ? await (await store()).get("accounts", id) : null;
  return account && account.sessionVersion === version ? account : null;
});
