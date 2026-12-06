import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { teamLogoPath, teamMonogram } from "./teamLogos.ts";

const CHAMPIONS_2026 = [
  ["LOUD", "LOUD"], ["Team Vitality", "VIT"], ["100 Thieves", "100T"], ["G2 Esports", "G2"], ["NRG", "NRG"], ["T1", "T1"],
  ["Nongshim RedForce", "NS"], ["Paper Rex", "PRX"], ["FUT Esports", "FUT"], ["Global Esports", "GE"], ["Team Liquid", "TL"],
  ["Karmine Corp", "KC"], ["JD Gaming", "JDG"], ["EDward Gaming", "EDG"], ["TYLOO", "TYL"], ["Xi Lai Gaming", "XLG"],
];

test("every Champions 2026 team (as seeded by DemoDataService) resolves to a bundled logo file", () => {
  for (const [name, tag] of CHAMPIONS_2026) {
    const path = teamLogoPath(tag, name);
    assert.ok(path, `${name} has no logo`);
    assert.ok(existsSync(fileURLToPath(new URL(`../public${path}`, import.meta.url))), `${path} is missing on disk`);
  }
});

test("name-only lookups work for bracket and scrim views", () => {
  assert.equal(teamLogoPath(null, "paper rex"), "/logos/prx.png");
});

test("a custom team reusing a pro tag does not borrow its logo", () => {
  assert.equal(teamLogoPath("T1", "Tuesday Night Five"), null);
  assert.equal(teamLogoPath("T1", null), "/logos/t1.png");
});

test("monograms are short and stable", () => {
  assert.deepEqual(teamMonogram("ABC", "Alpha Bravo"), teamMonogram("ABC", "Alpha Bravo"));
  assert.equal(teamMonogram(null, "Night Owls Club Five").text, "NOC");
  assert.equal(teamMonogram("ACEX", "Aces").text, "ACE");
});
