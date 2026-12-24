import Link from "next/link";
import { FindTree } from "@/components/find-tree";

export default function NotFound() {
  return (
    <div className="narrow page stack" style={{ "--space": "1.5rem" } as React.CSSProperties}>
      <h1>Nothing is planted here</h1>
      <p>This page or tree code does not exist. If you typed a code from a tag, check it and try again. A new planting appears once a reviewer approves it.</p>
      <FindTree />
      <p><Link href="/trees">See all trees</Link></p>
    </div>
  );
}
