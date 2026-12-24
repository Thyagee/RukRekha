import "server-only";
import type { z } from "zod";
import { newId } from "../ids";
import { Problem } from "../problem";
import type { programSchema } from "../schemas";
import { store } from "../store";
import type { Program } from "../types";

export const listPrograms = async () =>
  (await (await store()).list("programs")).sort((a, b) => Number(b.open) - Number(a.open) || a.name.localeCompare(b.name));

export const getProgram = async (id: string) => (/^[a-z0-9-]{1,60}$/.test(id) ? (await store()).get("programs", id) : null);

export async function createProgram(input: z.output<typeof programSchema>): Promise<Program> {
  const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "programme";
  const program: Program = {
    ...input,
    id: `${slug}-${newId().slice(0, 6)}`,
    open: true,
    pledged: 0,
    planted: 0,
    createdAt: new Date().toISOString(),
  };
  await (await store()).transaction(async (tx) => tx.set("programs", program));
  return program;
}

export async function setProgramOpen(id: string, open: boolean) {
  await (await store()).transaction(async (tx) => {
    const program = await tx.get("programs", id);
    if (!program) throw new Problem(404, "This programme no longer exists.");
    tx.set("programs", { ...program, open });
  });
}
