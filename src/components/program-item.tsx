import Link from "next/link";
import { count, trees } from "@/lib/format";
import type { Program } from "@/lib/types";

export function Progress({ program: p }: { program: Program }) {
  const share = (n: number) => `${Math.min(100, (n / p.goal) * 100)}%`;
  const waiting = Math.max(0, Math.min(p.pledged, p.goal) - p.planted);
  return (
    <div className="stack" style={{ "--space": "0.45rem" } as React.CSSProperties}>
      <div className="meter" aria-hidden="true">
        <i style={{ width: share(p.planted) }} />
        <i style={{ width: share(waiting) }} />
      </div>
      <p className="small">
        <b>{count(p.planted)} planted</b> and {count(p.pledged)} pledged, of {trees(p.goal)}
      </p>
    </div>
  );
}

export function ProgramItem({ program: p, level: Heading = "h3" }: { program: Program; level?: "h2" | "h3" }) {
  return (
    <li>
      <div className="stack" style={{ "--space": "0.5rem" } as React.CSSProperties}>
        <Heading><Link href={`/programs/${p.id}`}>{p.name}</Link></Heading>
        <p className="soft">{p.summary}</p>
      </div>
      <div className="stack" style={{ "--space": "0.5rem" } as React.CSSProperties}>
        <Progress program={p} />
        {!p.open && <p className="small soft">Not taking pledges right now.</p>}
      </div>
    </li>
  );
}
