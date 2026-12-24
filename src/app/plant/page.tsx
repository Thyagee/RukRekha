import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Closed } from "@/components/closed";
import { PlantingForm } from "@/components/planting-form";
import { currentAccount } from "@/lib/auth/session";
import { features } from "@/lib/config";
import { trees } from "@/lib/format";
import { openPledges } from "@/lib/services/pledge-lists";
import { listPrograms } from "@/lib/services/programs";

export const metadata: Metadata = { title: "Log a planting" };

export default async function Plant() {
  const { accounts, photos } = features();
  const account = await currentAccount();
  if (accounts && !account) redirect("/login?next=/plant");
  const [programs, pledges] = accounts ? await Promise.all([listPrograms(), openPledges()]) : [[], []];
  return (
    <div className="narrow page stack" style={{ "--space": "1.75rem" } as React.CSSProperties}>
      <header className="stack">
        <h1>Log a planting</h1>
        <p className="lead">Use one entry for one species planted in one place on one day.</p>
      </header>
      {!accounts ? <Closed /> : !photos ? <p className="notice">Photo storage is not set up on this site yet, so plantings cannot be logged.</p> : (
        <PlantingForm
          today={new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" })}
          purposes={[
            ...pledges.map((p) => ({ value: `pledge:${p.id}`, label: `Pledged trees: ${p.programName}, ${trees(p.quantity - p.matched)} left, for ${p.donorName}` })),
            ...programs.map((p) => ({ value: `program:${p.id}`, label: `Programme: ${p.name}` })),
          ]}
        />
      )}
    </div>
  );
}
