const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo" });
const numbers = new Intl.NumberFormat("en-GB");

export const day = (iso: string) => dayFormat.format(new Date(iso));
export const count = (n: number) => numbers.format(n);
export const trees = (n: number) => `${count(n)} ${n === 1 ? "tree" : "trees"}`;
export const height = (cm: number) => (cm < 100 ? `${cm} cm` : `${(cm / 100).toFixed(1)} m`);
export const shorten = (s: string, head = 10, tail = 6) => (s.length > head + tail + 1 ? `${s.slice(0, head)}…${s.slice(-tail)}` : s);
