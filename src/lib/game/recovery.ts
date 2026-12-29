import { DEFAULT_IDENTITY, autoTag } from "./identity";
import type { Club, Player, Position, Tier } from "./types";
import type { GameSave } from "./store";

type Dict = Record<string, unknown>;
export const isDict = (value: unknown): value is Dict => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown, fallback = "") => typeof value === "string" ? value.trim() || fallback : fallback;
const number = (value: unknown, fallback = 0) => {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
};
const color = (value: unknown, fallback: string) => typeof value === "string" && /^#[\da-f]{6}$/i.test(value) ? value : fallback;

/** Close incomplete containers; discard only an unfinished field/string, never evaluate raw text. */
export function parseResidual(raw: string): unknown {
  try { return JSON.parse(raw); } catch { /* damaged JSON */ }
  const start = raw["search"](/[\[{]/);
  if (start < 0) return null;
  const json = raw["slice"](start).replace(/,\s*([}\]])/g, "$1");
  const stack: string[] = [];
  let quoted = false;
  let escaped = false;
  let quoteStart = 0;
  for (let i = 0; i < json.length; i += 1) {
    const char = json[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
      continue;
    }
    if (char === '"') { quoted = true; quoteStart = i; }
    else if (char === "{" || char === "[") stack.push(char === "{" ? "}" : "]");
    else if (char === "}" || char === "]") {
      if (stack.at(-1) !== char) return null;
      stack.pop();
      if (!stack.length) {
        try { return JSON.parse(json.slice(0, i + 1)); } catch { return null; }
      }
    }
  }
  let prefix = quoted ? json.slice(0, quoteStart) : json;
  // A cut value like `"crestImage":"data:...` or a cut key is removed.
  prefix = prefix.replace(/(?:,\s*)?"[^"\\]*"\s*:\s*$/, "").replace(/[,\s:]+$/, "");
  try { return JSON.parse(prefix + [...stack].reverse().join("")); } catch { return null; }
}

function player(raw: unknown, index: number): Player | null {
  if (!isDict(raw) || !text(raw["name"])) return null;
  const positions: Position[] = ["GOL", "ZAG", "LAT", "MEI", "ATA"];
  const tiers: Tier[] = ["base", "medio", "craque"];
  const attrs = isDict(raw["attributes"]) ? raw["attributes"] : {};
  const overall = number(raw["overall"], 0);
  return {
    ...raw,
    id: text(raw["id"], `recovered-player-${index}`), name: text(raw["name"]),
    position: positions.find((p) => p === raw["position"]) ?? "MEI",
    tier: tiers.find((t) => t === raw["tier"]) ?? "base",
    age: number(raw["age"]), overall,
    attributes: { pace: number(attrs["pace"], overall), finishing: number(attrs["finishing"], overall), passing: number(attrs["passing"], overall), defending: number(attrs["defending"], overall), physical: number(attrs["physical"], overall) },
    stamina: number(raw["stamina"], 100), wear: number(raw["wear"]), salary: number(raw["salary"]), value: number(raw["value"]),
  };
}

function club(raw: unknown): Club | null {
  if (!isDict(raw)) return null;
  const identity = isDict(raw["identity"]) ? raw["identity"] : {};
  const name = text(identity["name"], text(raw["name"]));
  // Do not mistake player records (also named) or arbitrary objects for a club.
  if (!name || !("squad" in raw || "coins" in raw || "identity" in raw)) return null;
  const tactic = isDict(raw["tactic"]) ? raw["tactic"] : {};
  const postures = ["retranca", "equilibrio", "ofensivo", "contra-ataque", "pressao-alta"] as const;
  const formations = ["4-4-2", "4-3-3", "5-3-2", "3-5-2"] as const;
  const squad = Array.isArray(raw["squad"]) ? raw["squad"].map(player).filter((p): p is Player => p !== null) : [];
  return {
    ...raw,
    id: text(raw["id"], `recovered-${autoTag(name)}`), name, coins: number(raw["coins"]), reputation: number(raw["reputation"]), stadiumLevel: number(raw["stadiumLevel"], 1), squad,
    tactic: { posture: postures.find((p) => p === tactic["posture"]) ?? "equilibrio", formation: formations.find((f) => f === tactic["formation"]) ?? "4-4-2", intensity: number(tactic["intensity"], 6) },
    identity: {
      ...DEFAULT_IDENTITY, name, shortTag: text(identity["shortTag"], autoTag(name)).slice(0, 3).toUpperCase(),
      primary: color(identity["primary"], DEFAULT_IDENTITY.primary), secondary: color(identity["secondary"], DEFAULT_IDENTITY.secondary),
      crestPreset: text(identity["crestPreset"], "shield"),
      crestImage: typeof identity["crestImage"] === "string" && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(identity["crestImage"]) ? identity["crestImage"] : null,
    },
  };
}

/** Sanitize only unreadable fields; no random club, players, balance or opponent. */
export function sanitizeSave(value: unknown): GameSave | null {
  const parsed = typeof value === "string" ? parseResidual(value) : value;
  if (!isDict(parsed)) return null;
  if (isDict(parsed["state"])) return sanitizeSave(parsed["state"]);
  const recovered = club(parsed["club"]) ?? club(parsed);
  if (!recovered) return null;
  const record = isDict(parsed["record"]) ? parsed["record"] : {};
  const opponent = club(parsed["opponent"]) ?? {
    id: "recovered-opponent", name: "Adversário", coins: 0, reputation: 0, stadiumLevel: 1, squad: [], tactic: { posture: "equilibrio" as const, formation: "4-4-2" as const, intensity: 6 },
  };
  return {
    ...parsed, club: recovered, opponent,
    record: { wins: number(record["wins"]), draws: number(record["draws"]), losses: number(record["losses"]) },
    log: Array.isArray(parsed["log"]) ? parsed["log"].filter((entry): entry is string => typeof entry === "string") : [],
  };
}

export function recoverFragments(value: unknown, depth = 0): GameSave[] {
  if (depth > 8) return [];
  const parsed = typeof value === "string" ? parseResidual(value) : value;
  const direct = sanitizeSave(parsed);
  if (direct) return [direct];
  if (Array.isArray(parsed)) return parsed["flatMap"]((v) => recoverFragments(v, depth + 1));
  if (!isDict(parsed)) return [];
  return Object.entries(parsed).filter(([key]) => key !== "opponent").flatMap(([, v]) => recoverFragments(v, depth + 1));
}

export function isPreviousClub(save: GameSave) {
  return save.club.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes("machao da gama");
}
