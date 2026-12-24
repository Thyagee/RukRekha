"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { SendError } from "./form";
import { payPledge } from "./wallet";
import { WalletButtons } from "./wallet-buttons";

export function PledgeForm({ programId, adaPerTree }: { programId: string; adaPerTree: number }) {
  const router = useRouter();
  const id = useId();
  const [amount, setAmount] = useState("5");
  const n = Number(amount);
  const valid = Number.isInteger(n) && n >= 1 && n <= 100;
  return (
    <div className="form">
      <div className="field">
        <label htmlFor={id}>How many trees?</label>
        <input id={id} type="number" inputMode="numeric" min={1} max={100} value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <p aria-live="polite">{valid ? <>You will pay <b>{n * adaPerTree} test ADA</b> plus a small network fee.</> : "Enter a number from 1 to 100."}</p>
      <WalletButtons
        verb="Pay with"
        onPick={async (wallet) => {
          if (!valid) throw new SendError("Enter a number of trees from 1 to 100.");
          await payPledge(wallet, programId, n);
          router.push("/dashboard?pledged=1");
        }}
      />
    </div>
  );
}
