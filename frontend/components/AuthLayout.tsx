import Link from "next/link";
import { TeamLogo } from "./TeamLogo";

const SHOWCASE = [["Paper Rex", "PRX"], ["Team Vitality", "VIT"], ["LOUD", "LOUD"], ["G2 Esports", "G2"], ["T1", "T1"], ["NRG", "NRG"], ["Team Liquid", "TL"], ["EDward Gaming", "EDG"], ["Karmine Corp", "KC"], ["100 Thieves", "100T"]];

type Props = {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
  footer: React.ReactNode;
};

export function AuthLayout({ eyebrow, title, description, children, footer }: Props) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_.95fr]">
      <section className="auth-grid relative hidden overflow-hidden border-r border-white/[.07] bg-[#0e0f13] p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="relative z-10 flex items-center gap-3">
          <span className="grid size-10 place-items-center bg-[#ff4655] text-lg font-black text-white [clip-path:polygon(0_0,100%_0,100%_72%,72%_100%,0_100%)]">S</span>
          <span className="text-sm font-black tracking-[.24em]">SCRIMHUB</span>
          <span className="ml-1 border-l border-white/15 pl-3 text-[.62rem] font-semibold tracking-[.17em] text-zinc-500">ESPORTS HUB</span>
        </div>
        <div className="relative z-10 max-w-xl pb-20">
          <p className="eyebrow mb-5">Your team. Your server. Your next win.</p>
          <h1 className="text-5xl font-black leading-[1.03] tracking-[-.065em] xl:text-7xl">
            MAKE EVERY<br /><span className="accent-text">ROUND</span> COUNT.
          </h1>
          <p className="mt-6 max-w-md text-sm leading-7 text-zinc-400">
            Build your roster, run scrims, compete in tournaments, and track the climb. Your competitive esports hub.
          </p>
          <div className="mt-10 flex items-center gap-3 text-[.65rem] font-bold tracking-[.17em] text-zinc-500">
            <span className="h-px w-9 bg-[#ff4655]" /> PLAN · PLAY · REVIEW
          </div>
          <div className="mt-8">
            <p className="mb-3 text-[.6rem] font-bold tracking-[.18em] text-zinc-500">FEATURING THE CHAMPIONS 2026 FIELD</p>
            <div className="flex flex-wrap gap-2">{SHOWCASE.map(([name, tag]) => <TeamLogo key={tag} name={name} tag={tag} size={34} />)}</div>
          </div>
        </div>
        <div className="absolute inset-0 overflow-hidden"><div className="auth-art" /><div className="absolute bottom-10 right-10 text-[8rem] font-black tracking-[-.12em] text-white/[.025]">05</div></div>
        <p className="relative z-10 text-xs text-zinc-600">SCRIMHUB / COMPETITIVE ESPORTS</p>
      </section>

      <section className="relative flex min-h-screen items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[430px] animate-rise">
          <Link href="/login" className="mb-12 inline-flex items-center gap-2 text-xs font-black tracking-[.2em] text-zinc-300 lg:hidden">
            <span className="grid size-8 place-items-center bg-[#ff4655] text-sm text-white">S</span> SCRIMHUB
          </Link>
          <div className="mb-8">
            <p className="eyebrow mb-3">{eyebrow}</p>
            <h2 className="page-title text-4xl font-bold">{title}</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-400">{description}</p>
          </div>
          {children}
          <div className="mt-7 border-t border-white/[.07] pt-5 text-sm text-zinc-500">{footer}</div>
        </div>
      </section>
    </main>
  );
}
