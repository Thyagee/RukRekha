import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "How it works" };

export default function HowItWorks() {
  return (
    <div className="narrow page prose">
      <h1>How it works</h1>
      <p className="lead">Anyone can claim they planted a tree. RukRekha makes the claim specific, has a person check it, and makes later changes visible.</p>
      <h2>What a certificate proves</h2>
      <p>When a planting is approved, its facts are turned into a short fingerprint: the code, species, number of trees, date, district, coordinates and the photo&apos;s own fingerprint. That goes into a token on Cardano. If one of those facts is changed afterwards, the fingerprints stop matching.</p>
      <p>On a tree&apos;s page, <b>Check against Cardano</b> works out the fingerprint in your own browser and compares it with the one on the chain.</p>
      <h2>What it does not prove</h2>
      <ul>
        <li>It does not prove the trees exist. A reviewer judged a photo and a place, and people can be wrong.</li>
        <li>It does not prove the trees are alive today. Check-ins come from the planter and are not reviewed.</li>
        <li>It is not a carbon credit.</li>
      </ul>
      <h2>Rules in the contract</h2>
      <ul>
        <li>Only the verifier&apos;s key can issue certificates.</li>
        <li>Each transaction issues one certificate for one record, and its name can never be repeated.</li>
        <li>Whoever holds a certificate can destroy it. Nobody else can.</li>
      </ul>
      <h2>Pledges and test ADA</h2>
      <p>Donors pledge with test ADA on a Cardano test network. It is free and has no money value. Nothing on this site takes real money.</p>
      <h2>Sensor readings</h2>
      <p>The site can store soil moisture, temperature and humidity. Until real sensors are in the ground the readings come from a simulator, and the page says so.</p>
      <p className="row" style={{ marginTop: "1.5rem" }}><Link className="button" href="/trees">See the trees</Link><Link className="button quiet" href="/plant">Log a planting</Link></p>
    </div>
  );
}
