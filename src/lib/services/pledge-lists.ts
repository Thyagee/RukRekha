import "server-only";
import { store } from "../store";

// Apart from pledges.ts, whose Cardano library takes seconds to load on a cold start.

export const pledgesBy = async (accountId: string) =>
  (await (await store()).list("pledges", { accountId })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** Confirmed pledges that still need trees in the ground. */
export const openPledges = async () =>
  (await (await store()).list("pledges", { state: "confirmed" })).filter((p) => p.matched < p.quantity);
