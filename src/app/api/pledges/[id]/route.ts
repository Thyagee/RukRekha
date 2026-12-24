import { route } from "@/lib/api";
import { limit } from "@/lib/limits";
import { Problem } from "@/lib/problem";
import { witnessSchema } from "@/lib/schemas";
import { refreshPledge, submitPledge } from "@/lib/services/pledges";
import { store } from "@/lib/store";

export const maxDuration = 60;

export const POST = route<{ id: string }, "account", typeof witnessSchema>({ access: "account", schema: witnessSchema }, ({ account, params, input }) =>
  submitPledge(account, params.id, input.witness),
);

export const GET = route<{ id: string }, "account">({ access: "account" }, async ({ account, params }) => {
  await limit("pledge-look", account.id, 120, 15);
  const pledge = await (await store()).get("pledges", params.id);
  if (!pledge || pledge.accountId !== account.id) throw new Problem(404, "This pledge no longer exists.");
  const { state } = await refreshPledge(pledge);
  return { state };
});
