import { drawTree } from "@/lib/draw-tree";
import { day, trees } from "@/lib/format";
import { publicPlanting } from "@/lib/services/plantings";
import { SPECIES } from "@/lib/species";

/** The picture wallets show for a certificate. Every value in it is validated on the way in. */
export async function GET(_req: Request, ctx: RouteContext<"/api/trees/[code]/image">) {
  const p = await publicPlanting((await ctx.params).code);
  if (!p) return new Response("Not found", { status: 404 });
  const d = drawTree(p.species, p.id);
  const scale = 330 / d.height;
  const figure = [
    `<path d="${d.limbs}" fill="none" stroke="#4d4238" stroke-width="2.6" stroke-linecap="round"/>`,
    `<path fill="#4d4238" d="${d.wood}"/><path fill="#1d4a3c" d="${d.crown}"/><path fill="#2f6452" d="${d.light}"/><path fill="#c8324f" d="${d.flush}"/>`,
  ].join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" font-family="sans-serif" fill="#143a2f">
<rect width="600" height="600" fill="#cbdad6"/>
<g transform="translate(${300 - 50 * scale} ${410 - 330}) scale(${scale})">${figure}</g>
<path d="M0 410h600v6H0z"/>
<rect x="40" y="446" width="196" height="52" rx="8" fill="#f2b431"/><circle cx="62" cy="472" r="7" fill="#cbdad6"/>
<text x="82" y="482" font-size="28" font-weight="700">${p.id}</text>
<text x="40" y="536" font-size="24">${trees(p.quantity)}, ${SPECIES[p.species].name}</text>
<text x="40" y="568" font-size="20">${p.district}, ${day(p.plantedOn)}</text>
</svg>`;
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600", "Content-Security-Policy": "default-src 'none'", "Access-Control-Allow-Origin": "*" },
  });
}
