import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TreeMap } from "@/components/map";
import { PledgeForm } from "@/components/pledge-form";
import { Progress } from "@/components/program-item";
import { TreeTag } from "@/components/tag";
import { currentAccount } from "@/lib/auth/session";
import { features } from "@/lib/config";
import { day, trees } from "@/lib/format";
import { approvedPlantings } from "@/lib/services/plantings";
import { getProgram } from "@/lib/services/programs";
import { SPECIES } from "@/lib/species";

export async function generateMetadata({ params }: PageProps<"/programs/[id]">): Promise<Metadata> {
  return { title: (await getProgram((await params).id))?.name ?? "Programme" };
}

export default async function ProgramPage({ params }: PageProps<"/programs/[id]">) {
  const program = await getProgram((await params).id);
  if (!program) notFound();
  const [account, all] = await Promise.all([currentAccount(), approvedPlantings()]);
  const plantings = all.filter((p) => p.programId === program.id);
  const places = plantings.length
    ? plantings.map((p) => ({ lat: p.lat, lng: p.lng, title: p.id, detail: trees(p.quantity), href: `/trees/${p.id}` }))
    : [{ lat: program.lat, lng: program.lng, title: program.name }];
  return (
    <div className="wrap page split lean">
      <div className="stack" style={{ "--space": "1.75rem" } as React.CSSProperties}>
        <header className="stack">
          <h1>{program.name}</h1>
          <p className="lead">{program.summary}</p>
        </header>
        <Progress program={program} />
        <dl className="facts">
          <dt>District</dt><dd>{program.district}</dd>
          <dt>Species</dt><dd>{program.species.map((s) => SPECIES[s].name).join(", ")}</dd>
        </dl>
        <TreeMap places={places} short />
        <section className="stack">
          <h2>Planted so far</h2>
          {plantings.length ? (
            <ul className="stack">
              {plantings.map((p) => (
                <li key={p.id} className="row"><Link href={`/trees/${p.id}`}><TreeTag code={p.id} /></Link> {trees(p.quantity)}, {day(p.plantedOn)}</li>
              ))}
            </ul>
          ) : <p className="soft">Nothing yet. <Link href="/plant">Log a planting</Link> for this programme.</p>}
        </section>
      </div>
      <section className="panel stack">
        <h2>Pledge trees</h2>
        {!program.open ? <p>This programme is not taking pledges right now.</p>
          : features().sample ? <p>Pledges are switched off while the site shows sample data.</p>
          : !features().chain ? <p>Pledges open once this site is connected to Cardano.</p>
          : !account ? <p><Link href={`/login?next=/programs/${program.id}`}>Sign in</Link> and link a wallet to pledge.</p>
          : !account.wallet ? <p><Link href="/account">Link a wallet</Link> to pledge.</p>
          : <PledgeForm programId={program.id} adaPerTree={program.adaPerTree} />}
        <p className="small soft">You pay {program.adaPerTree} test ADA for each tree. Test ADA is free and has no money value.</p>
      </section>
    </div>
  );
}
