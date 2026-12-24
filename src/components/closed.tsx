import Link from "next/link";

/** Shown in place of a form while the site has no database behind it. */
export const Closed = () => (
  <p className="notice">
    Accounts are switched off while this site shows sample data. You can still <Link href="/trees">look through the records</Link> and see <Link href="/how-it-works">how it works</Link>.
  </p>
);
