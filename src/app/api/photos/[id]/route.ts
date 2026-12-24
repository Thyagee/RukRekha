import { failure } from "@/lib/api";
import { readPhoto } from "@/lib/services/photos";

export async function GET(_req: Request, ctx: RouteContext<"/api/photos/[id]">) {
  try {
    const data = await readPhoto((await ctx.params).id);
    if (!data) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch (error) {
    return failure(error);
  }
}
