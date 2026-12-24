import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <div className="narrow page prose">
      <h1>Privacy</h1>
      <h2>What we store</h2>
      <ul>
        <li>Your name, email, optional group and a scrambled form of your password.</li>
        <li>Your wallet&apos;s public addresses, if you link one.</li>
        <li>The plantings, photos, check-ins and pledges you add.</li>
        <li>For a short time, scrambled network addresses, to stop repeated sign-in attempts.</li>
      </ul>
      <h2>What is public</h2>
      <p>Approved plantings show your name or group, the place to about 11 metres, the photo and your notes. Your email is never shown.</p>
      <h2>What goes on Cardano</h2>
      <p>The tree code, species, number of trees, date, district and a fingerprint of the record. Your name is not included. Anything on a blockchain stays there for good, even after you delete your account.</p>
      <h2>Photos</h2>
      <p>Each photo is saved again without its hidden data, such as the camera&apos;s GPS position.</p>
      <h2>Cookies and other services</h2>
      <p>One cookie keeps you signed in and one remembers light or dark. There is no advertising or tracking. Maps load pictures from OpenStreetMap, which sees your network address when you open a page with a map.</p>
      <h2>Deleting your data</h2>
      <p>You can delete your account from the Account page. Approved plantings stay, without your name.</p>
    </div>
  );
}
