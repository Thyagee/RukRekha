"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Pledge } from "@/lib/types";
import { send } from "./form";

const TEXT = { unsigned: ["", "Not paid"], sent: ["", "Waiting for a block"], confirmed: ["good", "Paid"], expired: ["bad", "Not paid: the payment never reached a block"] } as const;

/** Looks again every 10 seconds, for five minutes, while a payment is on its way. */
export function PledgeState({ id, state }: { id: string; state: Pledge["state"] }) {
  const router = useRouter();
  const [now, setNow] = useState(state);
  useEffect(() => {
    if (now !== "sent") return;
    let left = 30;
    const timer = setInterval(async () => {
      if (--left <= 0) clearInterval(timer);
      const seen = await send<{ state: Pledge["state"] }>(`/api/pledges/${id}`, undefined, "GET").catch(() => null);
      if (seen && seen.state !== "sent") {
        setNow(seen.state);
        router.refresh();
      }
    }, 10_000);
    return () => clearInterval(timer);
  }, [id, now, router]);
  return <p className={`state ${TEXT[now][0]}`} role="status">{TEXT[now][1]}</p>;
}
