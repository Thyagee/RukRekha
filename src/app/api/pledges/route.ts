import { route } from "@/lib/api";
import { limit } from "@/lib/limits";
import { pledgeSchema } from "@/lib/schemas";
import { startPledge } from "@/lib/services/pledges";

export const maxDuration = 60;

export const POST = route({ access: "account", schema: pledgeSchema }, async ({ account, input }) => {
  await limit("pledge", account.id, 20, 60);
  return startPledge(account, input);
});
