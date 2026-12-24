"use client";

import { useRouter } from "next/navigation";
import { parseTreeCode } from "@/lib/code";
import { Form, SendButton, SendError, TextField, textOf } from "./form";

export function FindTree() {
  const router = useRouter();
  return (
    <Form
      onSend={async (data) => {
        const code = parseTreeCode(textOf(data, "code"));
        if (!code) throw new SendError("Codes look like RR-7KX2QD: RR, then six letters or numbers.", "code");
        router.push(`/trees/${code}`);
      }}
    >
      <TextField name="code" label="Tree code" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
      <div><SendButton>Find this tree</SendButton></div>
    </Form>
  );
}
