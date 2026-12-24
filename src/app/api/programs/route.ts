import { route } from "@/lib/api";
import { programSchema } from "@/lib/schemas";
import { createProgram } from "@/lib/services/programs";

export const POST = route({ access: "admin", schema: programSchema }, async ({ input }) => {
  const { id } = await createProgram(input);
  return { id };
});
