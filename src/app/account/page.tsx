import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DeleteAccount, LinkWallet, PasswordForm, ProfileForm, SignOut } from "@/components/account-forms";
import { Closed } from "@/components/closed";
import { currentAccount } from "@/lib/auth/session";
import { features } from "@/lib/config";
import { shorten } from "@/lib/format";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  if (!features().accounts) return <div className="narrow page stack"><h1>Account</h1><Closed /></div>;
  const account = await currentAccount();
  if (!account) redirect("/login?next=/account");
  return (
    <div className="narrow page stack" style={{ "--space": "2.75rem" } as React.CSSProperties}>
      <header className="row between"><div><h1>Account</h1><p className="soft">{account.email}</p></div><SignOut /></header>
      <section className="stack">
        <h2>Wallet</h2>
        {account.wallet && account.receiveAddress ? (
          <><p className="state good">Linked</p><p>Certificates are sent to <span title={account.receiveAddress}>{shorten(account.receiveAddress, 18, 8)}</span>.</p></>
        ) : (
          <p>Link a Cardano wallet to receive certificates, pledge trees and sign in without a password. You sign a short message. It costs nothing.</p>
        )}
        <LinkWallet linked={Boolean(account.wallet)} />
      </section>
      <section className="stack"><h2>Your details</h2><ProfileForm name={account.name} organisation={account.organisation ?? ""} /></section>
      <section className="stack"><h2>Password</h2><PasswordForm /></section>
      <section className="stack">
        <h2>Delete account</h2>
        <p>This removes your details, your unapproved plantings and your wallet link. Approved plantings stay public without your name. Certificates on Cardano cannot be removed.</p>
        <DeleteAccount />
      </section>
    </div>
  );
}
