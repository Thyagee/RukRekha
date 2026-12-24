import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import QRCode from "qrcode";
import { cache } from "react";
import { CertificateCheck } from "@/components/certificate-check";
import { LineChart } from "@/components/line-chart";
import { TreeMap } from "@/components/map";
import { TreeTag } from "@/components/tag";
import { TreeFigure } from "@/components/tree-figure";
import { explorerUrl } from "@/lib/cardano/explorer";
import { parseTreeCode } from "@/lib/code";
import { features, siteUrl } from "@/lib/config";
import { day, height, trees } from "@/lib/format";
import { hashRecord, toRecord } from "@/lib/record";
import { checkInsFor, publicPlanting, readingsFor } from "@/lib/services/plantings";
import { getProgram } from "@/lib/services/programs";
import { SPECIES } from "@/lib/species";

const load = cache(async (raw: string) => {
  const code = parseTreeCode(decodeURIComponent(raw));
  if (!code) notFound();
  if (code !== raw) permanentRedirect(`/trees/${code}`);
  return (await publicPlanting(code)) ?? notFound();
});

export async function generateMetadata({ params }: PageProps<"/trees/[code]">): Promise<Metadata> {
  const p = await load((await params).code);
  return { title: `${p.id}, ${SPECIES[p.species].name}`, description: `${trees(p.quantity)} planted in ${p.district} on ${day(p.plantedOn)}.` };
}

const CONDITION = { thriving: "Doing well", struggling: "Struggling", lost: "Lost" } as const;
const hour = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" });

export default async function Tree({ params }: PageProps<"/trees/[code]">) {
  const p = await load((await params).code);
  const [checkIns, readings, program, qr] = await Promise.all([
    checkInsFor(p.id),
    readingsFor(p.id),
    p.programId ? getProgram(p.programId) : null,
    QRCode.toString(`${siteUrl()}/trees/${p.id}`, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#143a2f" } }),
  ]);
  const record = toRecord(p);
  const cert = p.certificate;
  const s = SPECIES[p.species];
  const places = [{ lat: p.lat, lng: p.lng, title: p.id }];
  const qrSource = `data:image/svg+xml;base64,${Buffer.from(qr).toString("base64")}`;
  return (
    <>
      <header className="tree-hero">
        <div className="wrap">
          <div className="words">
            <TreeTag code={p.id} big />
            <h1>{trees(p.quantity)}, {s.name}</h1>
            <p className="lead">Planted in {p.district} on {day(p.plantedOn)} by {p.planterName}</p>
          </div>
          <TreeFigure species={p.species} seed={p.id} />
        </div>
      </header>
      <div className="wrap page split lean">
        <div className="stack" style={{ "--space": "3rem" } as React.CSSProperties}>
          <section className="stack">
            <h2>The record</h2>
            {/* eslint-disable-next-line @next/next/no-img-element -- already sized and cached by our own route */}
            {p.photoId && <img className="photo" src={`/api/photos/${p.photoId}`} alt={`The planting ${p.id} in ${p.district}`} />}
            <dl className="facts">
              <dt>Species</dt><dd>{s.name}, <i>{s.latin}</i></dd>
              <dt>Trees</dt><dd>{p.quantity}</dd>
              <dt>Planted</dt><dd>{day(p.plantedOn)}</dd>
              <dt>Place</dt><dd>{p.lat.toFixed(4)}, {p.lng.toFixed(4)}, {p.district}</dd>
              {program && <><dt>Programme</dt><dd><Link href={`/programs/${program.id}`}>{program.name}</Link></dd></>}
              {p.reviewedAt && <><dt>Approved</dt><dd>{day(p.reviewedAt)}</dd></>}
              {p.note && <><dt>Planter&apos;s note</dt><dd>{p.note}</dd></>}
            </dl>
            <TreeMap places={places} short />
          </section>

          <section className="stack" style={{ "--space": "1.5rem" } as React.CSSProperties}>
            <h2>Growth</h2>
            {checkIns.length ? (
              <>
                <p className="soft">Reported by the planter. Reviewers do not check these updates.</p>
                {checkIns.length > 1 && (
                  <LineChart title="Average height" unit="cm" points={checkIns.map((c) => ({ at: c.createdAt, label: day(c.on), value: c.heightCm }))} />
                )}
                <ol className="growth">
                  {[...checkIns].reverse().map((c) => (
                    <li key={c.id}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- already sized and cached by our own route */}
                      {c.photoId ? <img src={`/api/photos/${c.photoId}`} alt={`Check-in on ${day(c.on)}`} loading="lazy" /> : <span className="soft small">{day(c.on)}</span>}
                      <div>
                        {c.photoId && <p className="soft small">{day(c.on)}</p>}
                        <p><b>{height(c.heightCm)}</b>, {CONDITION[c.condition].toLowerCase()}</p>
                        {c.note && <p>{c.note}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="soft">No check-ins yet. The planter adds heights and photos as the trees grow.</p>
            )}
          </section>

          {readings.length > 1 && (
            <section className="stack" style={{ "--space": "1.5rem" } as React.CSSProperties}>
              <h2>Soil and air</h2>
              {readings.some((r) => r.simulated) && <p className="notice">These readings come from a simulator, not from a sensor in the ground.</p>}
              <LineChart title="Soil moisture" unit="%" points={readings.map((r) => ({ at: r.at, label: hour.format(new Date(r.at)), value: r.soilMoisture }))} />
              <LineChart title="Air temperature" unit="°C" points={readings.map((r) => ({ at: r.at, label: hour.format(new Date(r.at)), value: r.airTemperature }))} />
            </section>
          )}
        </div>

        <div className="stack" style={{ "--space": "1.5rem" } as React.CSSProperties}>
          <CertificateCheck
            record={record}
            fingerprint={hashRecord(record)}
            sample={Boolean(p.sample)}
            canCheck={features().chain}
            certificate={cert && { state: cert.state, network: cert.network, txHash: cert.txHash, explorer: cert.txHash ? explorerUrl(cert.network, cert.txHash) : null, confirmedOn: cert.confirmedAt ? day(cert.confirmedAt) : undefined }}
          />
          <section className="panel stack">
            <h2>Tag for this planting</h2>
            {/* eslint-disable-next-line @next/next/no-img-element -- a data URI made on the server */}
            <img className="qr" src={qrSource} alt={`QR code that opens the page of ${p.id}`} width={152} height={152} />
            <p className="small soft">Print it and fix it near the trees. Scanning it opens this page.</p>
            <a href={qrSource} download={`${p.id}.svg`}>Download the QR code</a>
          </section>
        </div>
      </div>
    </>
  );
}
