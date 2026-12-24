import type { Metadata } from "next";
import { FindTree } from "@/components/find-tree";
import { Scanner } from "@/components/scanner";

export const metadata: Metadata = { title: "Check a tree" };

export default function Verify() {
  return (
    <div className="wrap page">
      <header className="page-head">
        <h1>Check a tree</h1>
        <p className="lead">Scan the tag near the trees, or type its code. You do not need an account.</p>
      </header>
      <div className="split">
        <section className="panel stack"><h2>Type the code</h2><FindTree /></section>
        <section className="panel stack"><h2>Scan the tag</h2><Scanner /></section>
      </div>
    </div>
  );
}
