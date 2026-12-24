"use client";

import { useState } from "react";
import { hashRecord, type PlantingRecord } from "@/lib/record";
import { messageOf, send } from "./form";

type Shown = { state: "issuing" | "sent" | "confirmed" | "failed"; network?: string; txHash?: string; explorer: string | null; confirmedOn?: string };
type Answer = { state: Shown["state"] | null; onChain: { recordHash: string | null; quantity: string | null } | null };
type Result = { ok: boolean; lines: { good: boolean; text: string }[] };

export function CertificateCheck({ record, fingerprint, certificate, canCheck, sample }: { record: PlantingRecord; fingerprint: string; certificate?: Shown; canCheck: boolean; sample: boolean }) {
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [state, setState] = useState(certificate?.state);

  async function check() {
    setBusy(true);
    setProblem(null);
    setResult(null);
    try {
      const { onChain, state: now } = await send<Answer>(`/api/trees/${record.code}/certificate`, undefined, "GET");
      if (now) setState(now);
      if (now !== "confirmed") {
        setProblem(now === "sent" ? "The certificate is not in a block yet. Try again in a minute." : "There is no certificate on the chain for this planting.");
        return;
      }
      if (!onChain?.recordHash) throw new Error("The chain could not be read right now. Try again in a minute.");
      const same = hashRecord(record) === onChain.recordHash;
      const single = onChain.quantity === "1";
      setResult({
        ok: same && single,
        lines: [
          { good: same, text: same ? "The record on this page matches the one that was certified." : "The record on this page is different from the one that was certified." },
          { good: single, text: single ? "Exactly one certificate exists." : onChain.quantity === "0" ? "The certificate has been retired by its holder." : "The number of certificates could not be confirmed as one." },
        ],
      });
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel stack">
      <h2>Certificate</h2>
      {state === "confirmed" ? (
        <p className="state good">On Cardano{certificate?.confirmedOn ? ` since ${certificate.confirmedOn}` : ""}</p>
      ) : state === "sent" || state === "issuing" ? (
        <p className="state">Waiting for a block</p>
      ) : (
        <p>{sample ? "Sample records have no certificate." : "No certificate has been issued for this planting yet."}</p>
      )}

      {(state === "confirmed" || state === "sent") && canCheck && (
        <button type="button" className="button" onClick={check} aria-disabled={busy}>{busy ? "Reading the chain…" : "Check against Cardano"}</button>
      )}
      <div aria-live="polite" className="checks">
        {result?.lines.map((l) => <p key={l.text} className={`state ${l.good ? "good" : "bad"}`}>{l.text}</p>)}
        {problem && <p className="notice bad">{problem}</p>}
      </div>

      <details>
        <summary>Technical details</summary>
        <dl className="stack small" style={{ marginTop: "0.75rem" }}>
          <div><dt className="soft">Record fingerprint (BLAKE2b-256)</dt><dd className="hash">{fingerprint}</dd></div>
          {certificate?.txHash && (
            <div>
              <dt className="soft">Transaction on {certificate.network}</dt>
              <dd className="hash">{certificate.explorer ? <a href={certificate.explorer}>{certificate.txHash}</a> : certificate.txHash}</dd>
            </div>
          )}
          <div><dt className="soft">Certified facts</dt><dd><a href={`/api/trees/${record.code}/record`}>Open them as JSON</a></dd></div>
        </dl>
      </details>
    </section>
  );
}
