import { route } from "@/lib/api";
import { limit } from "@/lib/limits";
import { checkInSchema } from "@/lib/schemas";
import { addCheckIn } from "@/lib/services/plantings";

export const POST = route<{ code: string }, "account", typeof checkInSchema>({ access: "account", schema: checkInSchema }, async ({ account, params, input }) => {
  await limit("check-in", account.id, 60, 60);
  const { id } = await addCheckIn(account, params.code, input);
  return { id };
});
