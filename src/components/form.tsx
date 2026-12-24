"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";

export class SendError extends Error {
  constructor(message: string, public field?: string, public status?: number) {
    super(message);
  }
}

/** Sends JSON (or a file) to our own API and turns failures into messages. */
export async function send<T = unknown>(path: string, body?: unknown, method = "POST"): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body instanceof Blob || body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body),
    });
  } catch {
    throw new SendError("The site could not be reached. Check your connection, then try again.");
  }
  const answer = (await res.json().catch(() => ({}))) as { error?: string; field?: string };
  if (!res.ok) throw new SendError(answer.error ?? "Something failed on our side. Try again in a minute.", answer.field, res.status);
  return answer as T;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");

const FormState = createContext<{ field?: string; message?: string; busy: boolean }>({ busy: false });

/** Runs `onSend` with the form's values and shows whatever it throws. */
export function Form({ onSend, children, className = "form" }: { onSend: (data: FormData, form: HTMLFormElement) => Promise<void>; children: React.ReactNode; className?: string }) {
  const [state, setState] = useState<{ field?: string; message?: string; busy: boolean }>({ busy: false });
  const form = useRef<HTMLFormElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!state.message) return;
    const wrong = state.field ? form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(state.field)}"]`) : null;
    (wrong ?? summary.current)?.focus();
  }, [state]);

  return (
    <form
      ref={form}
      className={className}
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (state.busy) return;
        const target = e.currentTarget;
        setState({ busy: true });
        try {
          await onSend(new FormData(target), target);
          setState({ busy: false });
        } catch (error) {
          setState({ busy: false, message: messageOf(error), field: error instanceof SendError ? error.field : undefined });
        }
      }}
    >
      <FormState value={state}>
        {children}
        {state.message && (
          <p ref={summary} className="notice bad" role="alert" tabIndex={-1}>
            {state.message}
          </p>
        )}
      </FormState>
    </form>
  );
}

type FieldProps = { name: string; label: string; hint?: string; children: (attributes: { id: string; name: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) => React.ReactNode };

export function Field({ name, label, hint, children }: FieldProps) {
  const id = useId();
  const { field, message } = useContext(FormState);
  const wrong = field === name;
  const described = [hint && `${id}-hint`, wrong && `${id}-wrong`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
      {children({ id, name, "aria-describedby": described, "aria-invalid": wrong || undefined })}
      {wrong && <span className="wrong" id={`${id}-wrong`}>{message}</span>}
    </div>
  );
}

export function TextField({ hint, label, name, ...rest }: Omit<React.ComponentProps<"input">, "children"> & { name: string; label: string; hint?: string }) {
  return <Field name={name} label={label} hint={hint}>{(a) => <input {...rest} {...a} />}</Field>;
}

export function NoteField({ label = "Note (optional)", hint, name = "note" }: { label?: string; hint?: string; name?: string }) {
  return <Field name={name} label={label} hint={hint}>{(a) => <textarea rows={3} maxLength={500} {...a} />}</Field>;
}

export function SelectField({ options, name, label, hint, placeholder, ...rest }: Omit<React.ComponentProps<"select">, "children"> & { name: string; label: string; hint?: string; placeholder?: string; options: { value: string; label: string }[] }) {
  return (
    <Field name={name} label={label} hint={hint}>
      {(a) => (
        <select {...rest} {...a}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )}
    </Field>
  );
}

export function SendButton({ children, quiet }: { children: React.ReactNode; quiet?: boolean }) {
  const { busy } = useContext(FormState);
  return (
    <button className={quiet ? "button quiet" : "button"} aria-disabled={busy}>
      {busy ? "Working…" : children}
    </button>
  );
}

export const textOf = (data: FormData, name: string) => String(data.get(name) ?? "").trim();
export const numberOf = (data: FormData, name: string) => {
  const raw = textOf(data, name);
  return raw === "" ? undefined : Number(raw);
};
