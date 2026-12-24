import { route } from "@/lib/api";
import { reviewSchema } from "@/lib/schemas";
import { reviewPlanting } from "@/lib/services/plantings";

export const POST = route<{ code: string }, "admin", typeof reviewSchema>({ access: "admin", schema: reviewSchema }, async ({ account, params, input }) => {
  const { status } = await reviewPlanting(account, params.code, input);
  return { status };
});
