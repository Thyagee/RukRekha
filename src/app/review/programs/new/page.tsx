import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProgramForm } from "@/components/review-forms";
import { currentAccount } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Add a programme" };

export default async function NewProgram() {
  if (!(await currentAccount())?.admin) notFound();
  return <div className="narrow page stack" style={{ "--space": "1.75rem" } as React.CSSProperties}><h1>Add a programme</h1><ProgramForm /></div>;
}
