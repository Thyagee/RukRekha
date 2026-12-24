"use client";

import { useRouter } from "next/navigation";
import { Form, NoteField, numberOf, SelectField, send, SendButton, TextField, textOf } from "./form";
import { PhotoField, uploadPhoto } from "./photo-field";

export function CheckInForm({ code }: { code: string }) {
  const router = useRouter();
  return (
    <Form
      onSend={async (data) => {
        const photoId = await uploadPhoto(data, false);
        await send(`/api/plantings/${code}/check-ins`, { heightCm: numberOf(data, "heightCm"), condition: textOf(data, "condition"), note: textOf(data, "note"), photoId });
        router.push(`/trees/${code}`);
      }}
    >
      <div className="form-pair">
        <TextField name="heightCm" label="Average height in cm" type="number" inputMode="numeric" min={1} />
        <SelectField name="condition" label="How are they doing?" options={[{ value: "thriving", label: "Doing well" }, { value: "struggling", label: "Struggling" }, { value: "lost", label: "Lost" }]} />
      </div>
      <PhotoField label="Photo (optional)" />
      <NoteField hint="It becomes public." />
      <div><SendButton>Save check-in</SendButton></div>
    </Form>
  );
}
