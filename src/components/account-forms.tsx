"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Form, messageOf, send, SendButton, TextField, textOf } from "./form";
import { reloadTo } from "./reload-to";
import { linkWallet } from "./wallet";
import { WalletButtons } from "./wallet-buttons";

export function ProfileForm({ name, organisation }: { name: string; organisation: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  return (
    <Form
      onSend={async (data) => {
        setSaved(false);
        await send("/api/account", { name: textOf(data, "name"), organisation: textOf(data, "organisation") }, "PATCH");
        setSaved(true);
        router.refresh();
      }}
    >
      <TextField name="name" label="Your name" defaultValue={name} autoComplete="name" maxLength={80} />
      <TextField name="organisation" label="Group or organisation (optional)" hint="Used on plantings you log from now on." defaultValue={organisation} autoComplete="organization" maxLength={120} />
      <div className="row"><SendButton>Save details</SendButton><span role="status">{saved && "Details saved."}</span></div>
    </Form>
  );
}

export function PasswordForm() {
  const [saved, setSaved] = useState(false);
  return (
    <Form
      onSend={async (data, form) => {
        setSaved(false);
        await send("/api/account", { currentPassword: String(data.get("currentPassword")), newPassword: String(data.get("newPassword")) }, "PATCH");
        form.reset();
        setSaved(true);
      }}
    >
      <TextField name="currentPassword" label="Current password" type="password" autoComplete="current-password" />
      <TextField name="newPassword" label="New password" hint="At least 10 characters. Your other devices are signed out." type="password" autoComplete="new-password" />
      <div className="row"><SendButton>Change password</SendButton><span role="status">{saved && "Password changed."}</span></div>
    </Form>
  );
}

export function LinkWallet({ linked }: { linked: boolean }) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="stack">
      <WalletButtons verb={linked ? "Replace with" : "Link"} onPick={async (id) => { await linkWallet(id); router.refresh(); }} />
      {linked && (
        <button
          type="button"
          className="link-button"
          onClick={async () => {
            try {
              await send("/api/wallet", undefined, "DELETE");
              router.refresh();
            } catch (error) {
              setProblem(messageOf(error));
            }
          }}
        >
          Unlink this wallet
        </button>
      )}
      {problem && <p className="notice bad" role="alert">{problem}</p>}
    </div>
  );
}

export function SignOut() {
  return (
    <button type="button" className="button quiet" onClick={async () => { await send("/api/auth/logout").catch(() => {}); reloadTo("/"); }}>
      Sign out
    </button>
  );
}

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="button quiet" onClick={() => setOpen(true)}>Delete my account</button>;
  return (
    <Form onSend={async (data) => { await send("/api/account", { password: String(data.get("password")) }, "DELETE"); reloadTo("/"); }}>
      <TextField name="password" label="Enter your password to confirm" type="password" autoComplete="current-password" />
      <div className="row"><SendButton>Delete my account for good</SendButton><button type="button" className="link-button" onClick={() => setOpen(false)}>Keep my account</button></div>
    </Form>
  );
}
