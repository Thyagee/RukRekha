"use client";

import { useEffect, useState } from "react";
import { messageOf } from "./form";
import { installedWallets, type WalletOption } from "./wallet";

/** One button for each Cardano wallet found in this browser. */
export function WalletButtons({ verb, onPick }: { verb: string; onPick: (walletId: string) => Promise<void> }) {
  const [wallets, setWallets] = useState<WalletOption[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    // Extensions add themselves shortly after the page loads.
    const look = () => setWallets(installedWallets());
    const timers = [0, 400, 1500].map((ms) => setTimeout(look, ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  if (!wallets) return <p className="soft">Looking for wallets…</p>;
  if (!wallets.length) {
    return (
      <p className="notice">
        No Cardano wallet was found in this browser. Install a wallet such as Eternl or Lace, switch it to the Preprod test network, then reload this page.
      </p>
    );
  }
  return (
    <div className="stack">
      <div className="wallets">
        {wallets.map((w) => (
          <button
            key={w.id}
            type="button"
            className="button quiet"
            aria-disabled={busy !== null}
            onClick={async () => {
              if (busy) return;
              setBusy(w.id);
              setProblem(null);
              try {
                await onPick(w.id);
              } catch (error) {
                setProblem(messageOf(error));
              } finally {
                setBusy(null);
              }
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a data URI from the extension */}
            {w.icon && <img src={w.icon} alt="" />}
            {busy === w.id ? "Check your wallet…" : `${verb} ${w.name}`}
          </button>
        ))}
      </div>
      {problem && <p className="notice bad" role="alert">{problem}</p>}
    </div>
  );
}
