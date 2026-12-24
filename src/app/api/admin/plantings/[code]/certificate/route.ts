import { route } from "@/lib/api";
import { issueCertificate } from "@/lib/services/certificates";

export const maxDuration = 60;

export const POST = route<{ code: string }, "admin">({ access: "admin" }, async ({ params }) => {
  const { state, problem } = await issueCertificate(params.code);
  return { state, problem };
});
