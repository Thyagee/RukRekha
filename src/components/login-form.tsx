"use client";

import { Form, send, SendButton, TextField, textOf } from "./form";
import { reloadTo } from "./reload-to";
import { signInWithWallet } from "./wallet";
import { WalletButtons } from "./wallet-buttons";

const go = reloadTo;

export function LoginForm({ next }: { next: string }) {
  return (
    <Form
      onSend={async (data) => {
        await send("/api/auth/login", { email: textOf(data, "email"), password: String(data.get("password")) });
        go(next);
      }}
    >
      <TextField name="email" label="Email" type="email" autoComplete="email" />
      <TextField name="password" label="Password" type="password" autoComplete="current-password" />
      <div><SendButton>Sign in</SendButton></div>
    </Form>
  );
}

export const WalletLogin = ({ next }: { next: string }) => (
  <WalletButtons verb="Sign in with" onPick={async (id) => { await signInWithWallet(id); go(next); }} />
);
