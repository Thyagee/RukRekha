import { route } from "@/lib/api";
import { features } from "@/lib/config";
import { limit } from "@/lib/limits";
import { Problem } from "@/lib/problem";
import { readOnChain, refreshCertificate } from "@/lib/services/certificates";
import { publicPlanting } from "@/lib/services/plantings";

/** Fresh facts from the chain. The browser compares them with its own hash. */
export const GET = route<{ code: string }>({ access: "public" }, async ({ params, ip }) => {
  await limit("chain-look", ip, 60, 15);
  const planting = await publicPlanting(params.code);
  if (!planting) throw new Problem(404, "There is no approved planting with this code.");
  if (!features().chain) throw new Problem(503, "The Cardano connection is not set up on this site yet.");
  const certificate = await refreshCertificate(planting);
  const onChain = certificate?.state === "confirmed" ? await readOnChain(certificate) : null;
  return { state: certificate?.state ?? null, txHash: certificate?.txHash, onChain };
});
