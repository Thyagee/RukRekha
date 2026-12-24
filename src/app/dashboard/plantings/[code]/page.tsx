import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckInForm } from "@/components/check-in-form";
import { TreeTag } from "@/components/tag";
import { currentAccount } from "@/lib/auth/session";
import { day, trees } from "@/lib/format";
import { store } from "@/lib/store";
import { SPECIES } from "@/lib/species";

export const metadata: Metadata = { title: "Your planting" };

export default async function MyPlanting({ params, searchParams }: PageProps<"/dashboard/plantings/[code]">) {
  const [{ code }, { logged }, account] = await Promise.all([params, searchParams, currentAccount()]);
  if (!account) redirect("/login");
  const p = await (await store()).get("plantings", code);
  if (!p || p.planterId !== account.id) notFound();
  return (
    <div className="narrow page stack" style={{ "--space": "1.75rem" } as React.CSSProperties}>
      <header className="stack">
        <TreeTag code={p.id} big />
        <h1>{trees(p.quantity)}, {SPECIES[p.species].name}</h1>
        <p className="lead">{p.district}, planted {day(p.plantedOn)}</p>
      </header>
      {p.status === "submitted" && <p className={logged ? "notice good" : "notice"}>{logged ? "Your planting was sent for review." : "This planting is waiting for review."} It becomes public once a reviewer approves it.</p>}
      {p.status === "rejected" && <div className="notice bad stack"><p><b>A reviewer sent this back:</b> {p.reviewNote}</p><p><Link href="/plant">Log it again</Link> with the corrected details.</p></div>}
      {p.status === "approved" && (
        <>
          <p className="notice good">Approved. <Link href={`/trees/${p.id}`}>Open the public page</Link></p>
          <section className="panel stack">
            <h2>Check in on these trees</h2>
            <CheckInForm code={p.id} />
          </section>
        </>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized by our own route */}
      {p.photoId && <img className="photo" src={`/api/photos/${p.photoId}`} alt="Your photo of the planting" />}
      <p><Link href="/dashboard">Back to my trees</Link></p>
    </div>
  );
}
