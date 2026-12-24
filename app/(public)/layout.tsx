import { analyticsEnabled } from "@/lib/analytics";
import { PublicAnalytics } from "@/components/public-analytics";
import Link from "next/link";
import { ArrowUpRight, Menu, ScanLine } from "lucide-react";
import { published } from "@/lib/db";
import type { CSSProperties } from "react";
import { portfolioNavigation } from "@/lib/portfolio-presentation";
import { ThemeToggle } from "@/components/theme-toggle";

export default async function PublicLayout({children}:{children:React.ReactNode}) {
  const { profile,navigation,theme,animations } = await published();
  const links = portfolioNavigation(navigation);
  const homeLink = <Link className="brand" href="/" aria-label={`${profile.brand || profile.name} ${profile.name} homepage`}>
    <b>{profile.brand || profile.name}</b>
  </Link>;
  const style = {"--background":theme.background,"--surface":theme.surface,"--text":theme.text,"--muted":theme.muted,
    "--accent":theme.accent,"--display":theme.font==="system"?"system-ui":`"${theme.font} Variable"`,"--motion":animations.enabled?`${animations.duration}ms`:"0ms"} as CSSProperties;
  return <div className="site" style={style} data-mode={theme.light?"light":"dark"}>
    <a className="skip" href="#main">Skip to content</a>
    <header className="topbar"><div className="shell top-inner">
      {homeLink}
      <nav aria-label="Main" className="desktop-nav">{links.map(({label,href})=><Link key={label+href} href={href}>{label}</Link>)}</nav>
      <div className="top-actions"><Link className="exhibit-link" href="/"><ScanLine size={16}/> Exhibition</Link>
        <Link className="button small" href="/resume">Résumé <ArrowUpRight size={15}/></Link>
        <ThemeToggle />
        <details className="mobile-menu"><summary aria-label="Open menu"><Menu size={22}/></summary><nav aria-label="Mobile">{[...links,{label:"Exhibition",href:"/"}].map(({label,href})=><a href={href} key={label+href}>{label}</a>)}</nav></details>
      </div>
    </div></header>
    <main id="main">{children}</main>
    <footer className="footer"><div className="shell footer-inner">
      {homeLink}
      <span>© {new Date().getFullYear()} {profile.name}</span><nav aria-label="Footer"><Link href="/privacy">Privacy</Link><Link href="/contact">Contact</Link><Link href="/admin">Studio</Link></nav>
    </div></footer>
    {analyticsEnabled() && <PublicAnalytics />}
  </div>;
}
