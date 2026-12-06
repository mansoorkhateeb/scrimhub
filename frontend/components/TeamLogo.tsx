import Image from "next/image";
import { teamLogoPath, teamMonogram } from "../lib/teamLogos";

/**
 * A team's crest: the bundled logo for VALORANT Champions 2026 teams (matched by tag, then name),
 * otherwise a coloured monogram built from the team tag. Decorative by default because the team
 * name is always shown next to it; pass `labelled` when the crest stands alone.
 */
export function TeamLogo({ name, tag, size = 32, labelled = false, className = "" }: {
  name?: string | null; tag?: string | null; size?: number; labelled?: boolean; className?: string;
}) {
  if (!name && !tag) return null;
  const src = teamLogoPath(tag, name);
  const label = labelled ? `${name || tag || "Team"} logo` : "";
  if (src) {
    return <span className={`team-crest ${className}`} style={{ width: size, height: size }} role={labelled ? "img" : undefined} aria-label={label || undefined} aria-hidden={labelled ? undefined : true}>
      <Image src={src} alt="" width={size} height={size} />
    </span>;
  }
  const { text, hue } = teamMonogram(tag, name);
  return <span className={`team-monogram ${className}`} role={labelled ? "img" : undefined} aria-label={label || undefined} aria-hidden={labelled ? undefined : true}
    style={{ width: size, height: size, fontSize: Math.max(9, size * (text.length > 2 ? .3 : .38)), background: `linear-gradient(145deg, hsl(${hue} 70% 52%), hsl(${(hue + 30) % 360} 65% 32%))` }}>
    {text}
  </span>;
}
