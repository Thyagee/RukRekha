"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export function Nav({ links, theme }: { links: { href: string; label: string; button?: boolean }[]; theme?: "light" | "dark" }) {
  const path = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  // Remembering where it was opened closes the menu by itself after moving on.
  const open = openAt === path;
  return (
    <>
      <button type="button" className="button quiet menu-toggle" aria-expanded={open} aria-controls="menu" onClick={() => setOpenAt(open ? null : path)}>
        Menu
      </button>
      <nav id="menu" aria-label="Main" data-open={open}>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={l.button ? "button" : undefined} aria-current={path === l.href || path.startsWith(`${l.href}/`) ? "page" : undefined}>
            {l.label}
          </Link>
        ))}
        <ThemeButton initial={theme} />
      </nav>
    </>
  );
}

function ThemeButton({ initial }: { initial?: "light" | "dark" }) {
  const [theme, setTheme] = useState(initial);
  function flip() {
    const dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.cookie = `rr_theme=${next}; path=/; max-age=31536000; samesite=lax`;
    setTheme(next);
  }
  return (
    <button type="button" className="theme" onClick={flip} aria-label="Switch between light and dark">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 3.500a8.500 8.500 0 0 1 0 17Z" fill="currentColor" />
      </svg>
    </button>
  );
}
