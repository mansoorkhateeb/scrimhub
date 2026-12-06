"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";

type CurrentUser = { id: number; username: string; role: string; captainOf?: number | null };
type IconName = "overview" | "teams" | "scrims" | "trophy" | "leaderboard" | "shield" | "users" | "audit" | "console" | "settings" | "logout";

// Minimal stroke icons (24px grid) so the nav needs no icon dependency.
const ICON_PATHS: Record<IconName, string> = {
  overview: "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z",
  teams: "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.6a3 3 0 0 1 0 5.8",
  scrims: "M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M9.5 6.5 14.5 1.5M15 3l3 3",
  trophy: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3",
  leaderboard: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  shield: "M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3z",
  users: "M17 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 20v-1a4 4 0 0 0-3-3.87",
  audit: "M9 4h6M9 4a1 1 0 0 0-1 1v1h8V5a1 1 0 0 0-1-1M8 6H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-2M9 12h6M9 16h4",
  console: "M4 5h16v14H4zM8 10l2 2-2 2M12 14h4",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
};

export function Icon({ name, className = "size-[18px]" }: { name: IconName; className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true"><path d={ICON_PATHS[name]} /></svg>;
}

const links: { label: string; href: string; icon: IconName }[] = [
  { label: "Overview", href: "/dashboard", icon: "overview" },
  { label: "Teams", href: "/teams", icon: "teams" },
  { label: "Scrims", href: "/scrims", icon: "scrims" },
  { label: "Tournaments", href: "/tournaments", icon: "trophy" },
  { label: "Leaderboard", href: "/leaderboard", icon: "leaderboard" },
];

const adminLinks: { label: string; href: string; icon: IconName }[] = [
  { label: "Tournament management", href: "/admin/tournaments", icon: "shield" },
  { label: "User management", href: "/admin/users", icon: "users" },
  { label: "Audit log", href: "/admin/audit", icon: "audit" },
];

function Brand({ compact = false }: { compact?: boolean }) {
  return <Link href="/dashboard" className="flex items-center gap-3" aria-label="ScrimHub home">
    <span className="grid size-9 place-items-center bg-gradient-to-br from-[#ff5a68] to-[#d92637] text-base font-black text-white shadow-[0_8px_24px_-8px_rgba(255,70,85,.8)] [clip-path:polygon(0_0,100%_0,100%_72%,72%_100%,0_100%)]">S</span>
    {!compact && <span><span className="block text-xs font-black tracking-[.22em]">SCRIMHUB</span><span className="mt-0.5 block text-[.56rem] font-semibold tracking-[.18em] text-zinc-500">ESPORTS HUB</span></span>}
  </Link>;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [me, setMe] = useState<CurrentUser | null>(null);

  useEffect(() => { apiFetch("/api/auth/me").then(setMe).catch(() => {}); }, []);

  async function logout() {
    try { await apiFetch("/api/auth/logout", { method: "POST", body: "{}" }); } catch { /* signed out either way */ }
    // A full reload (not router.push) so no signed-in client state survives sign-out.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  const isActive = (href: string) => path === href || (href !== "/dashboard" && path.startsWith(`${href}/`)) || (href !== "/dashboard" && path === href);
  const navItem = (item: { label: string; href: string; icon: IconName }, mobile = false) => {
    const active = isActive(item.href);
    return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
      className={`group relative flex items-center gap-3 rounded-lg text-[.82rem] font-medium transition-colors ${mobile ? "shrink-0 whitespace-nowrap px-3 py-2" : "px-3 py-2.5"} ${active ? "bg-gradient-to-r from-[#ff4655]/[.16] to-[#ff4655]/[.04] text-white" : "text-zinc-400 hover:bg-white/[.05] hover:text-white"}`}>
      {!mobile && active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-[#ff4655]" aria-hidden="true" />}
      <Icon name={item.icon} className={`size-[18px] ${active ? "text-[#ff6b78]" : "text-zinc-500 group-hover:text-zinc-300"}`} />
      {item.label}
    </Link>;
  };
  const role = me?.role === "ADMIN" ? "Admin" : me?.captainOf ? "Team captain" : "Player";
  const crumbs = path.split("/").filter(Boolean);

  return (
    <div className="min-h-screen md:grid md:grid-cols-[248px_minmax(0,1fr)]">
      <a href="#main" className="sr-only z-50 rounded-lg bg-[#ff4655] px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      <aside className="app-sidebar sticky top-0 hidden h-screen flex-col px-4 py-6 md:flex" aria-label="Primary">
        <div className="mb-10 px-2"><Brand /></div>
        <p className="eyebrow mb-2 px-3 !text-[.56rem] !text-zinc-600">Workspace</p>
        <nav className="space-y-1" aria-label="Workspace">{links.map((item) => navItem(item))}</nav>
        {me?.role === "ADMIN" && <>
          <p className="eyebrow mb-2 mt-8 px-3 !text-[.56rem] !text-zinc-600">Administration</p>
          <nav className="space-y-1" aria-label="Administration">
            {adminLinks.map((item) => navItem(item))}
            <a href="/admin-console" className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[.82rem] font-medium text-zinc-400 hover:bg-white/[.05] hover:text-white">
              <Icon name="console" className="size-[18px] text-zinc-500 group-hover:text-zinc-300" />JSP console <span className="ml-auto text-xs" aria-hidden="true">↗</span>
            </a>
          </nav>
        </>}
        <div className="mt-auto rounded-xl border border-white/[.07] bg-white/[.025] p-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-[#ff4655]/30 to-[#ff4655]/10 text-sm font-bold text-[#ff8a94]" aria-hidden="true">{me?.username?.slice(0, 1).toUpperCase() || "P"}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{me?.username || "Player"}</p><p className="mt-0.5 text-[.65rem] text-zinc-500">{role}</p></div>
            <Link href="/settings" aria-label="Account settings" className="grid size-8 place-items-center rounded-md text-zinc-500 hover:bg-white/[.06] hover:text-white"><Icon name="settings" className="size-4" /></Link>
          </div>
          <button onClick={logout} className="mt-3 flex w-full items-center justify-between border-t border-white/[.06] pt-3 text-left text-[.72rem] text-zinc-400 hover:text-white">Sign out <Icon name="logout" className="size-3.5" /></button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-white/[.06] bg-[#07080b]/80 px-4 py-3 backdrop-blur-xl sm:px-7 md:px-10">
          <div className="flex items-center justify-between gap-4">
            <div className="md:hidden"><Brand compact /></div>
            <nav aria-label="Breadcrumb" className="hidden min-w-0 md:block">
              <ol className="flex items-center gap-2 text-[.7rem] font-semibold tracking-[.12em] text-zinc-500">
                <li className="text-[#ff4655]">SH</li>
                {(crumbs.length ? crumbs : ["overview"]).map((crumb, index) => <li key={`${crumb}-${index}`} className="flex items-center gap-2"><span aria-hidden="true">/</span><span className={index === crumbs.length - 1 || !crumbs.length ? "text-zinc-200" : ""}>{crumb.toUpperCase()}</span></li>)}
              </ol>
            </nav>
            <div className="flex items-center gap-3">
              <span className="hidden items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[.06] px-2.5 py-1 text-[.64rem] font-semibold text-emerald-200 sm:flex"><span className="size-1.5 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" /> Connected</span>
              <Link href="/settings" className="hidden text-[.78rem] text-zinc-300 hover:text-white sm:inline">{me?.username || "Account"}</Link>
              <button onClick={logout} className="text-xs text-zinc-400 hover:text-white md:hidden">Sign out</button>
            </div>
          </div>
          <nav className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-0.5 md:hidden" aria-label="Sections">{links.map((item) => navItem(item, true))}{me?.role === "ADMIN" && adminLinks.map((item) => navItem(item, true))}</nav>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1440px] px-4 py-7 outline-none sm:px-7 sm:py-9 lg:px-10">{children}</main>
      </div>
    </div>
  );
}
