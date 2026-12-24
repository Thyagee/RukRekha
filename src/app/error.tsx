"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="narrow page stack">
      <h1>This page could not be shown</h1>
      <p>Something failed on our side. Try again in a minute.</p>
      <button type="button" className="button" onClick={reset}>Try again</button>
    </div>
  );
}
