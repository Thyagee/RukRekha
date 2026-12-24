import "server-only";
import { createHash } from "node:crypto";
import { Problem } from "./problem";
import { store } from "./store";

/** Fixed-window limit kept in the store, so it holds across server instances. */
export async function limit(action: string, who: string, max: number, minutes: number) {
  const id = createHash("sha256").update(`${action}:${who}`).digest("hex");
  const now = Date.now();
  const allowed = await (await store()).transaction(async (tx) => {
    const seen = await tx.get("limits", id);
    const live = seen && Date.parse(seen.expiresAt) > now;
    if (live && seen.count >= max) return false;
    tx.set("limits", {
      id,
      count: live ? seen.count + 1 : 1,
      expiresAt: live ? seen.expiresAt : new Date(now + minutes * 60_000).toISOString(),
    });
    return true;
  });
  if (!allowed) throw new Problem(429, `Too many tries. Wait ${minutes} minutes, then try again.`);
}
