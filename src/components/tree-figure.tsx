import { drawTree } from "@/lib/draw-tree";
import type { SpeciesId } from "@/lib/species";

export function TreeFigure({ species, seed, height }: { species: SpeciesId; seed: string; height?: number }) {
  const d = drawTree(species, seed);
  return (
    <svg className="tree-figure" viewBox={`0 0 100 ${d.height}`} style={height ? { height, width: (height * 100) / d.height } : undefined} aria-hidden="true" focusable="false">
      <path className="limbs" d={d.limbs} />
      <path className="wood" d={d.wood} />
      <path className="crown" d={d.crown} />
      <path className="light" d={d.light} />
      <path className="flush" d={d.flush} />
    </svg>
  );
}
