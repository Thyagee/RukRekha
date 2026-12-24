"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DISTRICTS } from "@/lib/districts";
import { SPECIES, SPECIES_IDS } from "@/lib/species";
import { Field, Form, messageOf, NoteField, numberOf, SelectField, send, SendButton, TextField, textOf } from "./form";

export function ReviewForm({ code }: { code: string }) {
  const router = useRouter();
  const [decision, setDecision] = useState("approve");
  return (
    <Form
      onSend={async (data) => {
        await send(`/api/admin/plantings/${code}`, { decision, note: textOf(data, "note") });
        router.refresh();
      }}
    >
      <fieldset className="row">
        <legend className="legend">Decision</legend>
        <label className="choice"><input type="radio" name="decision" value="approve" checked={decision === "approve"} onChange={() => setDecision("approve")} /> Approve</label>
        <label className="choice"><input type="radio" name="decision" value="reject" checked={decision === "reject"} onChange={() => setDecision("reject")} /> Send back</label>
      </fieldset>
      {decision === "reject" && <NoteField label="What should the planter fix?" />}
      <div><SendButton>{decision === "approve" ? "Approve planting" : "Send back"}</SendButton></div>
    </Form>
  );
}

function ActionButton({ label, quiet, run }: { label: string; quiet?: boolean; run: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="stack" style={{ "--space": "0.5rem" } as React.CSSProperties}>
      <button
        type="button"
        className={quiet ? "button quiet" : "button"}
        aria-disabled={busy}
        onClick={async () => {
          if (busy) return;
          setBusy(true);
          setProblem(null);
          try {
            await run();
          } catch (error) {
            setProblem(messageOf(error));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Working…" : label}
      </button>
      {problem && <p className="notice bad" role="alert">{problem}</p>}
    </div>
  );
}

export function IssueButton({ code }: { code: string }) {
  const router = useRouter();
  return (
    <ActionButton
      label="Issue certificate"
      run={async () => {
        const { state, problem } = await send<{ state: string; problem?: string }>(`/api/admin/plantings/${code}/certificate`);
        router.refresh();
        if (state === "failed") throw new Error(problem);
      }}
    />
  );
}

export function ProgramToggle({ id, open }: { id: string; open: boolean }) {
  const router = useRouter();
  return <ActionButton quiet label={open ? "Stop taking pledges" : "Take pledges again"} run={async () => { await send(`/api/programs/${id}`, { open: !open }, "PATCH"); router.refresh(); }} />;
}

export function ProgramForm() {
  const router = useRouter();
  return (
    <Form
      onSend={async (data) => {
        const { id } = await send<{ id: string }>("/api/programs", {
          name: textOf(data, "name"), summary: textOf(data, "summary"), district: textOf(data, "district"),
          lat: numberOf(data, "lat"), lng: numberOf(data, "lng"), species: data.getAll("species"),
          goal: numberOf(data, "goal"), adaPerTree: numberOf(data, "adaPerTree"),
        });
        router.push(`/programs/${id}`);
      }}
    >
      <TextField name="name" label="Name" maxLength={80} />
      <Field name="summary" label="Summary" hint="What will be planted, and why there.">{(a) => <textarea rows={3} maxLength={400} {...a} />}</Field>
      <div className="form-pair">
        <SelectField name="district" label="District" placeholder="Choose a district" options={DISTRICTS.map((d) => ({ value: d, label: d }))} />
        <TextField name="lat" label="Latitude" inputMode="decimal" />
        <TextField name="lng" label="Longitude" inputMode="decimal" />
      </div>
      <fieldset className="stack" style={{ "--space": "0.5rem" } as React.CSSProperties}>
        <legend className="legend">Species</legend>
        {SPECIES_IDS.map((s) => <label key={s} className="choice"><input type="checkbox" name="species" value={s} /> {SPECIES[s].name}</label>)}
      </fieldset>
      <div className="form-pair">
        <TextField name="goal" label="Goal, in trees" type="number" min={1} inputMode="numeric" />
        <TextField name="adaPerTree" label="Test ADA for each tree" type="number" min={2} max={100} defaultValue={5} inputMode="numeric" />
      </div>
      <div><SendButton>Add programme</SendButton></div>
    </Form>
  );
}
