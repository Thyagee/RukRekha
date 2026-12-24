import type { Metadata } from "next";
import Link from "next/link";
import { TreeMap } from "@/components/map";
import { TreeTag } from "@/components/tag";
import { DISTRICTS } from "@/lib/districts";
import { count, day, height, trees } from "@/lib/format";
import { approvedPlantings } from "@/lib/services/plantings";
import { SPECIES, SPECIES_IDS } from "@/lib/species";

export const metadata: Metadata = { title: "Trees on record" };

export default async function Trees({ searchParams }: PageProps<"/trees">) {
  const query = await searchParams;
  const species = SPECIES_IDS.find((s) => s === query.species);
  const district = DISTRICTS.find((d) => d === query.district);
  const found = (await approvedPlantings()).filter((p) => (!species || p.species === species) && (!district || p.district === district));
  const places = found.map((p) => ({ lat: p.lat, lng: p.lng, title: p.id, detail: `${count(p.quantity)} × ${SPECIES[p.species].name}, ${p.district}`, href: `/trees/${p.id}` }));
  return (
    <div className="wrap page stack" style={{ "--space": "1.75rem" } as React.CSSProperties}>
      <header className="page-head" style={{ marginBottom: 0 }}>
        <h1>Trees on record</h1>
        <p className="lead">Plantings that a reviewer has approved.</p>
      </header>
      <form className="find" method="get">
        <div className="field">
          <label htmlFor="species">Species</label>
          <select id="species" name="species" defaultValue={species ?? ""}>
            <option value="">All species</option>
            {SPECIES_IDS.map((s) => <option key={s} value={s}>{SPECIES[s].name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="district">District</label>
          <select id="district" name="district" defaultValue={district ?? ""}>
            <option value="">All districts</option>
            {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <button className="button quiet">Show</button>
      </form>
      <TreeMap places={places} />
      {found.length ? (
        <>
          <p>{trees(found.reduce((n, p) => n + p.quantity, 0))} in {count(found.length)} {found.length === 1 ? "planting" : "plantings"}</p>
          <div className="scroll" tabIndex={0} role="region" aria-label="List of plantings">
            <table>
              <thead>
                <tr><th>Code</th><th>Species</th><th className="num">Trees</th><th>District</th><th>Planted</th><th className="num">Last height</th></tr>
              </thead>
              <tbody>
                {found.map((p) => (
                  <tr key={p.id}>
                    <td><Link href={`/trees/${p.id}`}><TreeTag code={p.id} /></Link></td>
                    <td>{SPECIES[p.species].name}</td>
                    <td className="num">{count(p.quantity)}</td>
                    <td>{p.district}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{day(p.plantedOn)}</td>
                    <td className="num">{p.latestHeightCm ? height(p.latestHeightCm) : "Not measured"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="notice">No planting matches. <Link href="/trees">Show every planting</Link> or <Link href="/plant">log one</Link>.</p>
      )}
    </div>
  );
}
