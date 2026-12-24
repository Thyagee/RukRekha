import { route } from "@/lib/api";
import { limit } from "@/lib/limits";
import { plantingSchema } from "@/lib/schemas";
import { submitPlanting } from "@/lib/services/plantings";

export const POST = route({ access: "account", schema: plantingSchema }, async ({ account, input }) => {
  await limit("planting", account.id, 40, 60);
  const { id } = await submitPlanting(account, input);
  return { code: id };
});
