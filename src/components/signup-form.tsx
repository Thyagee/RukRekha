"use client";

import Link from "next/link";
import { Form, send, SendButton, TextField, textOf } from "./form";
import { reloadTo } from "./reload-to";

export function SignupForm({ next, captcha }: { next: string; captcha?: string }) {
  return (
    <Form
      onSend={async (data) => {
        try {
          await send("/api/auth/signup", {
            name: textOf(data, "name"),
            organisation: textOf(data, "organisation"),
            email: textOf(data, "email"),
            password: String(data.get("password")),
            intent: data.get("intent"),
            recaptcha: textOf(data, "g-recaptcha-response") || undefined,
          });
        } catch (error) {
          // Each captcha answer works once.
          (window as unknown as { grecaptcha?: { reset(): void } }).grecaptcha?.reset();
          throw error;
        }
        reloadTo(next);
      }}
    >
      <TextField name="name" label="Your name" autoComplete="name" maxLength={80} />
      <TextField name="organisation" label="Group or organisation (optional)" hint="Shown on your plantings instead of your name." autoComplete="organization" maxLength={120} />
      <TextField name="email" label="Email" type="email" autoComplete="email" />
      <TextField name="password" label="Password" hint="At least 10 characters." type="password" autoComplete="new-password" />
      <fieldset className="stack" style={{ "--space": "0.6rem" } as React.CSSProperties}>
        <legend className="legend">What do you want to do first?</legend>
        <label className="choice"><input type="radio" name="intent" value="plant" defaultChecked /> Plant trees and log them</label>
        <label className="choice"><input type="radio" name="intent" value="pledge" /> Pledge trees for others to plant</label>
        <p className="small soft">You can do both later.</p>
      </fieldset>
      {captcha && <div className="g-recaptcha" data-sitekey={captcha} />}
      <p className="small soft">Your name or group is public on plantings you log. Read <Link href="/privacy">what we store</Link>.</p>
      <div><SendButton>Create account</SendButton></div>
    </Form>
  );
}
