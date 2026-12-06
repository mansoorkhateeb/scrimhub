import { BRACKET_LABELS, BRACKET_ORDER, type TournamentDetail, formatMatchTime, loserRoute, matchState, roundTitle, winnerRoute } from "./tournament";

function escapeXml(value: string) {
  return value.replace(/[<>&'"]/g, (character) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;" } as Record<string, string>)[character] || "&quot;");
}

/** Renders the whole bracket as a standalone SVG, from the same match data and routes the page shows. */
export function bracketSvg(tournament: TournamentDetail) {
  const columns = BRACKET_ORDER.map((key) => {
    const matches = tournament.matches.filter((match) => match.bracketType === key);
    const rounds = Array.from(new Set(matches.map((match) => match.round))).sort((a, b) => a - b);
    return { key, label: BRACKET_LABELS[key], rounds, matches };
  }).filter((group) => group.matches.length > 0);
  const columnWidth = 292;
  const cardWidth = 276;
  const cardHeight = 154;
  const cardGap = 12;
  const margin = 32;
  const width = Math.max(720, Math.max(...columns.map((group) => group.rounds.length), 1) * columnWidth + margin * 2);
  let y = 88;
  const sections: string[] = [];

  for (const group of columns) {
    const maxMatches = Math.max(...group.rounds.map((round) => group.matches.filter((match) => match.round === round).length), 1);
    const sectionHeight = 62 + maxMatches * (cardHeight + cardGap);
    const lastRound = group.rounds[group.rounds.length - 1];
    sections.push(`<text x="${margin}" y="${y + 22}" class="section">${escapeXml(group.label)}</text>`);
    group.rounds.forEach((round, roundIndex) => {
      const x = margin + roundIndex * columnWidth;
      const roundMatches = group.matches.filter((match) => match.round === round).sort((a, b) => a.number - b.number);
      sections.push(`<text x="${x}" y="${y + 48}" class="round">${escapeXml(roundTitle(group.key, round, lastRound))}</text>`);
      roundMatches.forEach((match, matchIndex) => {
        const top = y + 62 + matchIndex * (cardHeight + cardGap);
        const state = matchState(match);
        const statusColor = state.tone === "emerald" ? "#6ee7b7" : state.tone === "zinc" ? "#a1a1aa" : state.tone === "sky" ? "#7dd3fc" : state.tone === "amber" ? "#fcd34d" : "#ff6875";
        const right = x + cardWidth - 12;
        sections.push(`<g><rect x="${x}" y="${top}" width="${cardWidth}" height="${cardHeight}" rx="8" fill="#121318" stroke="#30313a"/>`);
        sections.push(`<text x="${x + 12}" y="${top + 20}" class="meta">MATCH ${match.number}</text><text x="${right}" y="${top + 20}" text-anchor="end" fill="${statusColor}" class="status">${escapeXml(state.label.toUpperCase())}</text>`);
        sections.push(`<text x="${x + 12}" y="${top + 48}" class="team">${escapeXml(match.teamAName || "TBD")}${match.winnerTeamId !== null && match.winnerTeamId === match.teamAId ? " ✓" : ""}</text><line x1="${x + 12}" y1="${top + 58}" x2="${right}" y2="${top + 58}" stroke="#30313a"/>`);
        sections.push(`<text x="${x + 12}" y="${top + 80}" class="team">${escapeXml(match.teamBName || "TBD")}${match.winnerTeamId !== null && match.winnerTeamId === match.teamBId ? " ✓" : ""}</text>`);
        sections.push(`<text x="${x + 12}" y="${top + 101}" class="meta">${escapeXml(formatMatchTime(match.scheduledAt))}</text>`);
        sections.push(`<text x="${x + 12}" y="${top + 123}" class="route winner">WINNER → ${escapeXml(winnerRoute(match, tournament.matches))}</text>`);
        sections.push(`<text x="${x + 12}" y="${top + 142}" class="route loser">LOSER → ${escapeXml(loserRoute(match, tournament.matches))}</text></g>`);
      });
    });
    y += sectionHeight + 20;
  }

  const height = y + 24;
  const heading = `${tournament.name} · ${tournament.seriesFormat} · ScrimHub Esports Hub`;
  const resetNote = tournament.grandFinalReset ? "Grand-final reset enabled if the losers-bracket finalist wins the first final." : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" fill="#090a0d"/>
    <text x="${margin}" y="36" class="brand">SCRIMHUB / ESPORTS HUB</text>
    <text x="${margin}" y="64" class="title">${escapeXml(heading)}</text>
    <style>text{font-family:Arial,Helvetica,sans-serif}.brand{font-size:11px;font-weight:bold;letter-spacing:2px;fill:#ff6875}.title{font-size:19px;font-weight:bold;fill:#f4f4f5}.section{font-size:14px;font-weight:bold;letter-spacing:1.4px;fill:#c4c4cc}.round{font-size:11px;font-weight:bold;fill:#a1a1aa}.meta{font-size:9px;font-weight:bold;letter-spacing:.5px;fill:#8b8d97}.status{font-size:9px;font-weight:bold;letter-spacing:.4px}.team{font-size:12px;fill:#e4e4e7}.route{font-size:8.5px;font-weight:bold}.winner{fill:#a7f3d0}.loser{fill:#fcd34d}.note{font-size:9px;fill:#8b8d97}</style>
    ${resetNote ? `<text x="${margin}" y="${height - 10}" class="note">${escapeXml(resetNote)}</text>` : ""}
    ${sections.join("")}
  </svg>`;
  return { svg, width, height };
}

function saveFile(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Generates the image in the browser and downloads it; nothing is uploaded. */
export async function downloadBracket(tournament: TournamentDetail, format: "png" | "svg") {
  const { svg, width, height } = bracketSvg(tournament);
  const baseName = tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tournament";
  if (format === "svg") {
    saveFile(`${baseName}-bracket.svg`, new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    return;
  }
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Unable to render the bracket image"));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  const scale = Math.min(2, 8192 / width, 8192 / height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not create the bracket image");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const png = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Unable to create the PNG image")), "image/png");
  });
  saveFile(`${baseName}-bracket.png`, png);
}
