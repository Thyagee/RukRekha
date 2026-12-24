import type { Metadata } from "next";
import { Stick_No_Bills, Yaldevi } from "next/font/google";
import { cookies } from "next/headers";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Nav } from "@/components/nav";
import { currentAccount } from "@/lib/auth/session";
import { features, siteUrl } from "@/lib/config";
import "./globals.css";

const stencil = Stick_No_Bills({ subsets: ["latin"], variable: "--font-stencil", display: "swap" });
const text = Yaldevi({ subsets: ["latin", "sinhala"], variable: "--font-text", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const description = "Tree-planting records in Sri Lanka that anyone can check, certified on the Cardano test network.";
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: "RukRekha, the tree line", template: "%s | RukRekha" },
    description,
    openGraph: { siteName: "RukRekha", type: "website", description },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const saved = (await cookies()).get("rr_theme")?.value;
  const theme = saved === "light" || saved === "dark" ? saved : undefined;
  const { sample } = features();
  const account = await currentAccount();
  const links = [
    { href: "/trees", label: "Trees" },
    { href: "/programs", label: "Programmes" },
    { href: "/verify", label: "Check a tree" },
    { href: "/how-it-works", label: "How it works" },
    ...(account?.admin ? [{ href: "/review", label: "Review" }] : []),
    ...(account ? [{ href: "/dashboard", label: "My trees" }, { href: "/account", label: "Account" }] : [{ href: "/login", label: "Sign in" }]),
    { href: "/plant", label: "Log a planting", button: true },
  ];
  return (
    <html lang="en" data-theme={theme} className={`${stencil.variable} ${text.variable}`} suppressHydrationWarning>
      <body>
        <a className="skip" href="#content">Skip to content</a>
        {sample && (
          <aside className="sample-bar" aria-label="About this data">
            <p className="wrap">
              <b>Sample data.</b> These plantings are invented to show how the site works. No tree or certificate behind them is real.
            </p>
          </aside>
        )}
        <header className="top">
          <div className="wrap">
            <Link className="brand" href="/">
              <Logo />
              <b>RukRekha</b>
              <span lang="si">රුක් රේඛා</span>
            </Link>
            <Nav links={links} theme={theme} />
          </div>
        </header>
        <main id="content">{children}</main>
        <footer className="foot">
          <div className="wrap">
            <p>RukRekha runs on a Cardano test network. Test ADA has no money value.</p>
            <ul>
              <li><Link href="/how-it-works">How it works</Link></li>
              <li><Link href="/privacy">Privacy</Link></li>
              <li><a href="https://github.com/Thyagee/RukRekha">Source code</a></li>
            </ul>
          </div>
        </footer>
      </body>
    </html>
  );
}
