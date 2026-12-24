import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import Script from "next/script";
import { Closed } from "@/components/closed";
import { SignupForm } from "@/components/signup-form";
import { currentAccount } from "@/lib/auth/session";
import { env, features } from "@/lib/config";
import { nextPath } from "@/lib/next-path";

export const metadata: Metadata = { title: "Create an account" };

export default async function Signup({ searchParams }: PageProps<"/signup">) {
  const next = nextPath((await searchParams).next);
  if (await currentAccount()) redirect(next);
  const captcha = env().RECAPTCHA_SITE_KEY;
  return (
    <div className="narrow page stack" style={{ "--space": "1.75rem" } as React.CSSProperties}>
      <h1>Create an account</h1>
      {!features().accounts ? <Closed /> : (
        <>
          {captcha && <Script src="https://www.google.com/recaptcha/api.js" nonce={(await headers()).get("x-nonce") ?? undefined} />}
          <SignupForm next={next} captcha={captcha} />
          <p>Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link></p>
        </>
      )}
    </div>
  );
}
