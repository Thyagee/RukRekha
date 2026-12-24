import { route } from "@/lib/api";
import { programPatchSchema } from "@/lib/schemas";
import { setProgramOpen } from "@/lib/services/programs";

export const PATCH = route<{ id: string }, "admin", typeof programPatchSchema>({ access: "admin", schema: programPatchSchema }, ({ params, input }) =>
  setProgramOpen(params.id, input.open),
);
