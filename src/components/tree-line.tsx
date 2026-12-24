import Link from "next/link";
import { day, trees } from "@/lib/format";
import { SPECIES } from "@/lib/species";
import type { Planting } from "@/lib/types";
import { TreeFigure } from "./tree-figure";

/** Drawn height follows the last measured height, softened so saplings stay visible. */
const drawn = (p: Planting) => Math.round(92 + Math.min(1, Math.sqrt((p.latestHeightCm ?? 25) / 220)) * 148);

/** Every approved planting, oldest first, standing on one line. */
export function TreeLine({ plantings }: { plantings: Planting[] }) {
  const ordered = [...plantings].sort((a, b) => a.plantedOn.localeCompare(b.plantedOn)).slice(-24);
  return (
    <div className="tree-line" role="region" aria-label="Plantings in order of planting date" tabIndex={0}>
      <ol>
        {ordered.map((p, i) => {
          const year = p.plantedOn.slice(0, 4);
          const newYear = year !== ordered[i - 1]?.plantedOn.slice(0, 4);
          return (
            <li key={p.id} data-year={newYear ? year : undefined}>
              <Link href={`/trees/${p.id}`} style={{ "--i": i } as React.CSSProperties}>
                <span className="tree-line-tip">
                  <b>{SPECIES[p.species].name}</b>
                  {trees(p.quantity)} in {p.district}, {day(p.plantedOn)}
                </span>
                <TreeFigure species={p.species} seed={p.id} height={drawn(p)} />
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
