import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Closed } from "@/components/closed";
import { LoginForm, WalletLogin } from "@/components/login-form";
import { currentAccount } from "@/lib/auth/session";
import { features } from "@/lib/config";
import { nextPath } from "@/lib/next-path";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login({ searchParams }: PageProps<"/login">) {
  const next = nextPath((await searchParams).next);
  if (await currentAccount()) redirect(next);
  return (
    <div className="narrow page stack" style={{ "--space": "1.75rem" } as React.CSSProperties}>
      <h1>Sign in</h1>
      {!features().accounts ? <Closed /> : (
        <>
          <LoginForm next={next} />
          <p>New here? <Link href={`/signup?next=${encodeURIComponent(next)}`}>Create an account</Link></p>
          <section className="panel stack">
            <h2>Use your wallet</h2>
            <p>This works once a wallet is linked to your account.</p>
            <WalletLogin next={next} />
          </section>
        </>
      )}
    </div>
  );
}
