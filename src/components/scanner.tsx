"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { parseTreeCode } from "@/lib/code";

export function Scanner() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!on) return;
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    void (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error("insecure");
        const { default: jsQR } = await import("jsqr");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const v = video.current;
        if (stopped || !v) return stop();
        v.srcObject = stream;
        await v.play();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        const look = () => {
          if (stopped) return;
          const scale = Math.min(1, 640 / (v.videoWidth || 640));
          canvas.width = Math.round(v.videoWidth * scale);
          canvas.height = Math.round(v.videoHeight * scale);
          if (canvas.width && canvas.height) {
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            const seen = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data;
            const code = seen && parseTreeCode(seen);
            if (code) {
              stop();
              router.push(`/trees/${code}`);
              return;
            }
            if (seen) setMessage("That QR code is not a RukRekha tag. Keep looking for one with a code like RR-7KX2QD.");
          }
          timer = setTimeout(look, 150);
        };
        look();
      } catch {
        if (stopped) return;
        stop();
        setOn(false);
        setMessage("The camera could not be opened. Allow camera access in your browser, or type the code instead.");
      }
    })();
    return stop;
  }, [on, router]);

  return (
    <div className="scanner stack">
      {on ? (
        <>
          <video ref={video} muted playsInline aria-label="Camera picture" />
          <button type="button" className="button quiet" onClick={() => setOn(false)}>Close the camera</button>
        </>
      ) : (
        <>
          <p>Your camera picture stays on this device.</p>
          <button type="button" className="button" onClick={() => { setMessage(null); setOn(true); }}>Open the camera</button>
        </>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
