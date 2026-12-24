import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Closed } from "@/components/closed";
import { Logo } from "@/components/logo";
import { PledgeState } from "@/components/pledge-state";
import { TreeTag } from "@/components/tag";
import { currentAccount } from "@/lib/auth/session";
import { badgesFor } from "@/lib/badges";
import { features } from "@/lib/config";
import { count, day, trees } from "@/lib/format";
import { plantingsBy, plantingsForPledge } from "@/lib/services/plantings";
import { pledgesBy } from "@/lib/services/pledge-lists";
import { SPECIES } from "@/lib/species";
import type { Planting } from "@/lib/types";

export const metadata: Metadata = { title: "My trees" };

const STATUS = { submitted: ["", "Waiting for review"], approved: ["good", "Approved"], rejected: ["bad", "Sent back"] } as const;

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  if (!features().accounts) return <div className="narrow page stack"><h1>My trees</h1><Closed /></div>;
  const account = await currentAccount();
  if (!account) redirect("/login?next=/dashboard");
  const [plantings, everyPledge, { pledged }] = await Promise.all([plantingsBy(account.id), pledgesBy(account.id), searchParams]);
  const pledges = everyPledge.filter((p) => p.state !== "unsigned");
  const planted = await Promise.all(pledges.map((p) => plantingsForPledge(p.id)));
  const badges = badgesFor(plantings, pledges);

  const mine = (
    <section key="plant" className="stack">
      <div className="row between"><h2>Plantings</h2><Link className="button quiet" href="/plant">Log a planting</Link></div>
      {plantings.length ? <PlantingTable plantings={plantings} /> : <p className="notice">You have not logged a planting yet. <Link href="/plant">Log your first one</Link>. You need a photo and the place.</p>}
    </section>
  );
  const pledging = (
    <section key="pledge" className="stack">
      <div className="row between"><h2>Pledges</h2><Link className="button quiet" href="/programs">Pledge trees</Link></div>
      {pledges.length ? (
        <ul className="program-list">
          {pledges.map((p, i) => (
            <li key={p.id}>
              <div>
                <h3><Link href={`/programs/${p.programId}`}>{p.programName}</Link></h3>
                <p>{trees(p.quantity)}, {count(p.lovelace / 1e6)} test ADA, {day(p.createdAt)}</p>
              </div>
              <div className="stack" style={{ "--space": "0.5rem" } as React.CSSProperties}>
                <PledgeState id={p.id} state={p.state} />
                {planted[i].map((t) => <p key={t.id}><Link href={`/trees/${t.id}`}><TreeTag code={t.id} /></Link> {trees(t.quantity)} planted</p>)}
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="notice">You have not pledged trees yet. <Link href="/programs">Choose a programme</Link> to start.</p>}
    </section>
  );

  return (
    <div className="wrap page stack" style={{ "--space": "3rem" } as React.CSSProperties}>
      <header className="page-head" style={{ marginBottom: 0 }}>
        <h1>My trees</h1>
        {pledged && <p className="notice good">Your pledge was sent. It is confirmed once it reaches a block, usually within a minute.</p>}
        {!account.wallet && features().chain && <p className="notice"><Link href="/account">Link a wallet</Link> so certificates can reach you.</p>}
      </header>
      {account.intent === "pledge" ? [pledging, mine] : [mine, pledging]}
      <section className="stack">
        <h2>Badges</h2>
        <ul className="badges">
          {badges.map((b) => (
            <li key={b.id} data-earned={b.earned}>
              <Logo />
              <b>{b.name}<span className="sr-only">{b.earned ? ", earned" : ", not earned yet"}</span></b>
              <span>{b.how}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function PlantingTable({ plantings }: { plantings: Planting[] }) {
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="Your plantings">
      <table>
        <thead><tr><th>Code</th><th>Species</th><th className="num">Trees</th><th>Planted</th><th>Review</th><th>Certificate</th></tr></thead>
        <tbody>
          {plantings.map((p) => (
            <tr key={p.id}>
              <td><Link href={`/dashboard/plantings/${p.id}`}><TreeTag code={p.id} /></Link></td>
              <td>{SPECIES[p.species].name}</td>
              <td className="num">{count(p.quantity)}</td>
              <td style={{ whiteSpace: "nowrap" }}>{day(p.plantedOn)}</td>
              <td><span className={`state ${STATUS[p.status][0]}`}>{STATUS[p.status][1]}</span></td>
              <td>{p.certificate?.state === "confirmed" ? "Issued" : p.certificate?.state === "sent" ? "On its way" : "Not yet"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
