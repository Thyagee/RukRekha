import { failure } from "@/lib/api";
import { Problem } from "@/lib/problem";
import { hashRecord, toRecord } from "@/lib/record";
import { publicPlanting } from "@/lib/services/plantings";

/** The certified facts, so anyone can hash them with their own tools. */
export async function GET(_req: Request, ctx: RouteContext<"/api/trees/[code]/record">) {
  try {
    const planting = await publicPlanting((await ctx.params).code);
    if (!planting) throw new Problem(404, "There is no approved planting with this code.");
    const record = toRecord(planting);
    return Response.json(
      { record, blake2b256: hashRecord(record), sample: Boolean(planting.sample) },
      { headers: { "Access-Control-Allow-Origin": "*" } },
    );
  } catch (error) {
    return failure(error);
  }
}
