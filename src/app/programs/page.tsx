import type { Metadata } from "next";
import { ProgramItem } from "@/components/program-item";
import { listPrograms } from "@/lib/services/programs";

export const metadata: Metadata = { title: "Programmes" };

export default async function Programs() {
  const programs = await listPrograms();
  return (
    <div className="wrap page">
      <header className="page-head">
        <h1>Programmes</h1>
        <p className="lead">Pledge trees to a place that needs them, or plant trees that someone has already pledged.</p>
      </header>
      {programs.length ? (
        <ul className="program-list">{programs.map((p) => <ProgramItem key={p.id} program={p} level="h2" />)}</ul>
      ) : (
        <p className="notice">There are no programmes yet. A reviewer can add the first one from the Review page.</p>
      )}
    </div>
  );
}
