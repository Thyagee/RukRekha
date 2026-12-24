import { features } from "@/lib/config";

export const dynamic = "force-dynamic";

export const GET = () => Response.json({ ok: true, ...features() });
