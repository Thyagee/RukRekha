import Link from "next/link";
import { FindTree } from "@/components/find-tree";
import { ProgramItem } from "@/components/program-item";
import { TreeLine } from "@/components/tree-line";
import { count, trees } from "@/lib/format";
import { approvedPlantings } from "@/lib/services/plantings";
import { listPrograms } from "@/lib/services/programs";

export default async function Home() {
  const [plantings, programs] = await Promise.all([approvedPlantings(), listPrograms()]);
  const total = plantings.reduce((n, p) => n + p.quantity, 0);
  const districts = new Set(plantings.map((p) => p.district)).size;
  return (
    <>
      <section className="sky">
        <div className="wrap sky-words">
          <h1>Every tree on the line has a record</h1>
          <div className="stack">
            <p>
              RukRekha keeps the place, date and photo of trees planted in Sri Lanka. A reviewer checks each planting, and a certificate on
              Cardano shows if anyone changes the record later.
            </p>
            <div className="row">
              <Link className="button" href="/plant">Log a planting</Link>
              <Link className="button quiet" href="/programs">Pledge trees</Link>
            </div>
          </div>
        </div>
        {plantings.length ? (
          <TreeLine plantings={plantings} />
        ) : (
          <p className="wrap" style={{ paddingBlock: "3rem" }}>The line is empty. The first approved planting will stand here.</p>
        )}
      </section>

      <section className="band">
        <div className="wrap split lean">
          <div className="stack" style={{ "--space": "1.5rem" } as React.CSSProperties}>
            <h2>From sapling to certificate</h2>
            <ol className="steps">
              <li><h3>Someone plants and logs it</h3><p>The planter marks the spot on a map, adds the date and species, and uploads a photo.</p></li>
              <li><h3>A reviewer checks it</h3><p>Someone else compares the photo, place and numbers. Unclear plantings go back with a note.</p></li>
              <li><h3>A certificate is issued</h3><p>One token goes to the planter&apos;s wallet, or to the donor whose pledge paid for the trees.</p></li>
              <li><h3>The planter keeps checking in</h3><p>New heights and photos show whether the trees are still alive.</p></li>
            </ol>
          </div>
          <aside className="panel stack">
            <h2>Check a tree</h2>
            <p>Every planting has a code on its tag, such as RR-7KX2QD.</p>
            <FindTree />
            <p className="small soft">
              {plantings.length > 0 && <>{trees(total)} on record, from {count(plantings.length)} plantings in {count(districts)} districts. </>}
              <Link href="/trees">See them all</Link>
            </p>
          </aside>
        </div>
      </section>

      {programs.length > 0 && (
        <section className="wrap" style={{ paddingBottom: "var(--section)" }}>
          <div className="row between" style={{ marginBottom: "1.25rem" }}>
            <h2>Programmes that need trees</h2>
            <Link href="/programs">All programmes</Link>
          </div>
          <ul className="program-list">
            {programs.filter((x) => x.open).slice(0, 3).map((x) => <ProgramItem key={x.id} program={x} />)}
          </ul>
        </section>
      )}
    </>
  );
}
