// Logos for the VALORANT Champions 2026 field, stored in /public/logos/<file>.png.
// Source: vlr.gg team pages (owcdn.net CDN), downloaded once for local/demo use. They are the teams' trademarks.
const LOGO_FILES: Record<string, string> = {
  loud: "loud", vit: "vit", "100t": "100t", g2: "g2", nrg: "nrg", t1: "t1", ns: "ns", prx: "prx",
  fut: "fut", ge: "ge", tl: "tl", kc: "kc", jdg: "jdg", edg: "edg", tyl: "tyl", xlg: "xlg",
};

// Name aliases so places that only know the team name (bracket, scrims) still find the logo.
const NAME_TO_TAG: Record<string, string> = {
  "loud": "loud", "team vitality": "vit", "vitality": "vit", "100 thieves": "100t", "g2 esports": "g2", "g2": "g2",
  "nrg": "nrg", "nrg esports": "nrg", "t1": "t1", "nongshim redforce": "ns", "paper rex": "prx", "fut esports": "fut",
  "global esports": "ge", "team liquid": "tl", "karmine corp": "kc", "jd gaming": "jdg", "jdg esports": "jdg",
  "edward gaming": "edg", "tyloo": "tyl", "xi lai gaming": "xlg",
};

function normalize(value: string | null | undefined) {
  return (value || "").trim().toLowerCase();
}

/** Public path of the team's logo, or null when the team has no bundled logo. */
export function teamLogoPath(tag?: string | null, name?: string | null): string | null {
  // The name decides when it is known, so a custom team that happens to use the tag "T1" doesn't borrow T1's logo.
  if (normalize(name)) {
    const byName = NAME_TO_TAG[normalize(name)];
    return byName ? `/logos/${LOGO_FILES[byName]}.png` : null;
  }
  const byTag = LOGO_FILES[normalize(tag)];
  return byTag ? `/logos/${byTag}.png` : null;
}

/** Up to three characters and a stable hue for teams without a logo. */
export function teamMonogram(tag?: string | null, name?: string | null) {
  const source = (tag || name || "?").trim();
  const text = (tag ? tag : source.split(/\s+/).map((word) => word[0]).join("")).slice(0, 3).toUpperCase() || "?";
  let hash = 0;
  for (const character of source.toLowerCase()) hash = (hash * 31 + character.charCodeAt(0)) % 360;
  return { text, hue: hash };
}
