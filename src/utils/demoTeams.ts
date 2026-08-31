import type { MatchPlayer, MatchPositionGroup, MatchTeam } from "./matchEngine";
import type { PlayerRoleId } from "./playerRoles";
import { DEFAULT_INSTRUCTIONS } from "./teamInstructions";

const FIRST = [
  "Ravi",
  "Tarcísio",
  "Juliano",
  "Nélson",
  "Bruno",
  "Caio",
  "Wesley",
  "Ademir",
  "Fabinho",
  "Ítalo",
  "Kauan",
  "Otávio",
  "Rogério",
  "Léo",
  "Danilo",
  "Mateus",
];
const LAST = [
  "Barreto",
  "Andrade",
  "Fontes",
  "Sampaio",
  "Queiroz",
  "Vilela",
  "Moreira",
  "Aragão",
  "Bittencourt",
  "Cerqueira",
  "Rocha",
  "Nogueira",
  "Peixoto",
  "Assunção",
  "Teixeira",
  "Bastos",
];

const SHAPE: MatchPositionGroup[] = ["GK", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "ATK", "ATK"];
const BENCH_SHAPE: MatchPositionGroup[] = ["GK", "DEF", "DEF", "MID", "MID", "ATK", "ATK"];

/** Funções padrão por vaga da formação (laterais nas pontas da linha de 4). */
const STARTER_ROLES: PlayerRoleId[] = [
  "gk-tradicional",
  "def-lateral-defensivo",
  "def-equilibrado",
  "def-destruidor",
  "def-lateral-atacante",
  "mid-combativo",
  "mid-regista",
  "mid-organizador-avancado",
  "mid-extremo",
  "atk-finalizador",
  "atk-segundo-avancado",
];

const BENCH_ROLES: PlayerRoleId[] = [
  "gk-tradicional",
  "def-equilibrado",
  "def-lateral-atacante",
  "mid-box-to-box",
  "mid-equilibrado",
  "atk-pivo",
  "atk-segundo-avancado",
];

/** Siglas de vaga do 4-4-2 e do banco (filtro estrito das funções). */
const SHAPE_TAGS = ["GOL", "LD", "ZAG", "ZAG", "LE", "VOL", "MC", "MEI", "ME", "ATA", "ATA"];
const BENCH_TAGS = ["GOL", "ZAG", "LD", "VOL", "MC", "ATA", "ATA"];

function makePlayer(
  prefix: string,
  index: number,
  group: MatchPositionGroup,
  overall: number,
  role?: PlayerRoleId,
  slotTag?: string,
): MatchPlayer {
  const spread = () => Math.round(overall - 6 + Math.random() * 12);
  const base = spread();
  return {
    id: `${prefix}-${index}`,
    name: `${FIRST[(index * 3) % FIRST.length]} ${LAST[(index * 5 + prefix.length) % LAST.length]}`,
    group,
    slotTag,
    finishing: group === "ATK" ? Math.min(99, base + 6) : group === "GK" ? Math.max(20, base - 25) : base,
    passing: group === "MID" ? Math.min(99, base + 5) : base,
    defending: group === "GK" || group === "DEF" ? Math.min(99, base + 6) : Math.max(20, base - 8),
    stamina: 100,
    role,
    leadership: Math.max(20, Math.min(99, base + (group === "GK" || group === "DEF" ? 6 : 0) - 4 + ((index * 7) % 12))),
    crossing: Math.max(20, Math.min(99, base - 6 + ((index * 5) % 16))),
    setPiece: Math.max(20, Math.min(99, base - 8 + ((index * 11) % 20))),
    foot: index % 3 === 0 ? "E" : "D",
  };
}

function buildTeam(
  id: string,
  name: string,
  badge: string,
  overall: number,
  posture: MatchTeam["posture"],
): MatchTeam {
  return {
    id,
    name,
    badge,
    posture,
    subsUsed: 0,
    instructions: { ...DEFAULT_INSTRUCTIONS },
    starters: SHAPE.map((group, i) => makePlayer(id, i, group, overall, STARTER_ROLES[i], SHAPE_TAGS[i])),
    bench: BENCH_SHAPE.map((group, i) => makePlayer(`${id}b`, i + 20, group, overall - 4, BENCH_ROLES[i], BENCH_TAGS[i])),
  };
}

/** Favorito (overall 82, ofensivo) x zebra (overall 63, contra-ataque). */
export function createDemoTeams(): { home: MatchTeam; away: MatchTeam } {
  return {
    home: buildTeam("fav", "Rio Verde FC", "RV", 82, "ofensiva"),
    away: buildTeam("und", "Serra Azul EC", "SA", 63, "contra-ataque"),
  };
}

export function teamOverall(team: MatchTeam) {
  const vals = team.starters.map((p) => (p.finishing + p.passing + p.defending) / 3);
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}
