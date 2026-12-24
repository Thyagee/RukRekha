import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IssueButton, ProgramToggle, ReviewForm } from "@/components/review-forms";
import { TreeTag } from "@/components/tag";
import { currentAccount } from "@/lib/auth/session";
import { features } from "@/lib/config";
import { day, trees } from "@/lib/format";
import { recipientOf, refreshCertificate } from "@/lib/services/certificates";
import { approvedPlantings, waitingPlantings } from "@/lib/services/plantings";
import { listPrograms } from "@/lib/services/programs";
import { SPECIES } from "@/lib/species";

export const metadata: Metadata = { title: "Review" };

export default async function Review() {
  const account = await currentAccount();
  if (!account?.admin) notFound();
  const [waiting, approved, programs] = await Promise.all([waitingPlantings(), approvedPlantings(), listPrograms()]);
  const { chain } = features();
  const open = approved.filter((p) => p.certificate?.state !== "confirmed").slice(0, 25);
  const pending = await Promise.all(
    open.map(async (p) => ({
      p,
      cert: chain ? await refreshCertificate(p).catch(() => p.certificate) : p.certificate,
      ready: Boolean(await recipientOf(p)),
    })),
  );
  return (
    <div className="wrap page stack" style={{ "--space": "3.5rem" } as React.CSSProperties}>
      <header className="page-head" style={{ marginBottom: 0 }}><h1>Review</h1></header>
      <section className="stack" style={{ "--space": "1.5rem" } as React.CSSProperties}>
        <h2>Waiting for you ({waiting.length})</h2>
        {!waiting.length && <p className="notice good">Every planting has been reviewed.</p>}
        {waiting.map((p) => (
          <article key={p.id} className="panel review-item">
            {/* eslint-disable-next-line @next/next/no-img-element -- already sized by our own route */}
            <img className="photo" src={`/api/photos/${p.photoId}`} alt={`Photo sent with ${p.id}`} />
            <div className="stack">
              <h3>{trees(p.quantity)}, {SPECIES[p.species].name}</h3>
              <dl className="facts">
                <dt>Code</dt><dd>{p.id}</dd>
                <dt>Planter</dt><dd>{p.planterName}</dd>
                <dt>Planted</dt><dd>{day(p.plantedOn)}</dd>
                <dt>Place</dt><dd>{p.district}, <a href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=16/${p.lat}/${p.lng}`} target="_blank" rel="noreferrer">{p.lat.toFixed(4)}, {p.lng.toFixed(4)}</a></dd>
                {p.pledgeId && <><dt>For</dt><dd>A pledge</dd></>}
                {p.note && <><dt>Note</dt><dd>{p.note}</dd></>}
              </dl>
              {p.planterId === account.id ? <p className="notice">This is your own planting, so another reviewer has to check it.</p> : <ReviewForm code={p.id} />}
            </div>
          </article>
        ))}
      </section>

      <section className="stack">
        <h2>Certificates to issue</h2>
        {!chain && <p className="notice">Cardano is not connected on this site yet. Set the Blockfrost and verifier settings to issue certificates.</p>}
        {pending.length ? (
          <ul className="program-list">
            {pending.map(({ p, cert, ready }) => (
              <li key={p.id}>
                <div className="stack" style={{ "--space": "0.4rem" } as React.CSSProperties}>
                  <p><Link href={`/trees/${p.id}`}><TreeTag code={p.id} /></Link> {trees(p.quantity)}, {SPECIES[p.species].name}</p>
                  {cert?.state === "failed" && <p className="state bad">Last try failed: {cert.problem}</p>}
                </div>
                {cert?.state === "sent" || cert?.state === "issuing" ? <p className="state">Waiting for a block</p>
                  : cert?.state === "confirmed" ? <p className="state good">Issued</p>
                  : !ready ? <p className="soft">Waiting for the owner to link a wallet.</p>
                  : chain ? <IssueButton code={p.id} /> : null}
              </li>
            ))}
          </ul>
        ) : <p className="soft">Every approved planting has its certificate.</p>}
      </section>

      <section className="stack">
        <div className="row between"><h2>Programmes</h2><Link className="button quiet" href="/review/programs/new">Add a programme</Link></div>
        {programs.length ? (
          <ul className="program-list">
            {programs.map((x) => (
              <li key={x.id}><h3><Link href={`/programs/${x.id}`}>{x.name}</Link></h3><ProgramToggle id={x.id} open={x.open} /></li>
            ))}
          </ul>
        ) : <p className="soft">There are no programmes yet.</p>}
      </section>
    </div>
  );
}
