/**
 * Perfil detalhado do jogador: atributos derivados, dados de contrato,
 * moral e metadados de NFT. Tudo é derivado de forma determinística do id
 * (para não invalidar saves antigos) e o contrato é persistido em localStorage.
 */

import type { MatchPlayer } from "./matchEngine";
import { playerOverall } from "./clubTactics";

const CONTRACT_KEY = "fnft:contracts:v1";

export type Foot = "Destro" | "Canhoto" | "Ambidestro";
export type Tier = "Bronze" | "Prata" | "Ouro" | "Craque";

export interface PlayerContract {
  gamesLeft: number;
  gamesTotal: number;
  /** Salário por partida (moedas). */
  salary: number;
  /** Partidas disputadas pelo clube. */
  matches: number;
}

export interface AttributeGroup {
  label: string;
  items: { key: string; label: string; value: number }[];
}

export interface PlayerProfile {
  overall: number;
  tier: Tier;
  age: number;
  nationality: string;
  foot: Foot;
  secondary: string[];
  moraleLabel: string;
  moraleIcon: string;
  tokenId: string;
  groups: AttributeGroup[];
  /** Lista achatada usada pelo comparador. */
  flat: { key: string; label: string; value: number }[];
}

const NATIONS = ["Brasil", "Argentina", "Portugal", "Uruguai", "Colômbia", "Espanha", "França", "Nigéria"];
const FEET: Foot[] = ["Destro", "Destro", "Destro", "Canhoto", "Ambidestro"];
const SECONDARY: Record<MatchPlayer["group"], string[][]> = {
  GK: [[], ["LIB"]],
  DEF: [["LAT"], ["VOL"], ["ZAG"], []],
  MID: [["VOL"], ["MEI"], ["PTA"], ["ALA"]],
  ATK: [["PTA"], ["SA"], ["MEI"], []],
};
const POSITION_LABEL: Record<MatchPlayer["group"], string> = {
  GK: "GOL",
  DEF: "ZAG",
  MID: "MC",
  ATK: "ATA",
};

export function positionLabel(group: MatchPlayer["group"]) {
  return POSITION_LABEL[group];
}

function hash(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 100000) / 100000;
  };
}

const clamp = (n: number) => Math.max(20, Math.min(99, Math.round(n)));

/** Atributo derivado: base + variação determinística. */
function derive(rnd: () => number, base: number, spread = 14) {
  return clamp(base - spread / 2 + rnd() * spread);
}

export function moraleOf(player: MatchPlayer): { label: string; icon: string } {
  if (player.stamina >= 85) return { label: "Excelente", icon: "🔥" };
  if (player.stamina >= 65) return { label: "Boa", icon: "🟢" };
  if (player.stamina >= 45) return { label: "Regular", icon: "🟡" };
  return { label: "Baixa", icon: "🔴" };
}

export function tierOf(overall: number): Tier {
  if (overall >= 85) return "Craque";
  if (overall >= 78) return "Ouro";
  if (overall >= 70) return "Prata";
  return "Bronze";
}

export function buildProfile(player: MatchPlayer): PlayerProfile {
  const rnd = hash(player.id);
  const overall = playerOverall(player);
  const drawn = 18 + Math.floor(rnd() * 18);
  const age = player.age ?? drawn;
  const nationality = NATIONS[Math.floor(rnd() * NATIONS.length)]!;
  const foot = player.foot === "E" ? "Canhoto" : FEET[Math.floor(rnd() * FEET.length)]!;
  const secondaryOpts = SECONDARY[player.group];
  const secondary = secondaryOpts[Math.floor(rnd() * secondaryOpts.length)] ?? [];

  const tecnicos: AttributeGroup = {
    label: "Técnicos",
    items: [
      { key: "finishing", label: "Finalização", value: clamp(player.finishing) },
      { key: "shortPass", label: "Passe curto", value: clamp(player.passing) },
      { key: "crossing", label: "Lançamento / Cruzamento", value: clamp(player.crossing ?? derive(rnd, player.passing)) },
      { key: "dribble", label: "Drible", value: derive(rnd, (player.finishing + player.passing) / 2) },
      { key: "tackling", label: "Desarme", value: clamp(player.defending) },
      { key: "heading", label: "Cabeceio", value: derive(rnd, (player.finishing + player.defending) / 2) },
    ],
  };
  const fisicos: AttributeGroup = {
    label: "Físicos",
    items: [
      { key: "pace", label: "Velocidade / Aceleração", value: derive(rnd, overall + 4) },
      { key: "strength", label: "Força física", value: derive(rnd, overall) },
      { key: "staminaAttr", label: "Fôlego", value: derive(rnd, overall + 2) },
      { key: "jump", label: "Impulsão", value: derive(rnd, overall) },
    ],
  };
  const mentais: AttributeGroup = {
    label: "Mentais & Táticos",
    items: [
      { key: "vision", label: "Visão de jogo", value: derive(rnd, player.passing) },
      { key: "positioning", label: "Posicionamento", value: derive(rnd, overall) },
      { key: "composure", label: "Frieza / Pênaltis", value: clamp(player.setPiece ?? derive(rnd, player.finishing)) },
      { key: "leadership", label: "Liderança", value: clamp(player.leadership ?? derive(rnd, overall - 4)) },
    ],
  };
  const groups = [tecnicos, fisicos, mentais];
  if (player.group === "GK") {
    groups.push({
      label: "Goleiro",
      items: [
        { key: "reflexes", label: "Reflexos", value: derive(rnd, player.defending + 4) },
        { key: "elasticity", label: "Elasticidade", value: derive(rnd, player.defending) },
        { key: "rushing", label: "Saída de gol", value: derive(rnd, player.defending - 2) },
        { key: "kicking", label: "Jogo com os pés", value: clamp(player.passing) },
      ],
    });
  }

  const morale = moraleOf(player);
  return {
    overall,
    tier: tierOf(overall),
    age,
    nationality,
    foot,
    secondary,
    moraleLabel: morale.label,
    moraleIcon: morale.icon,
    tokenId: `#${Math.floor(rnd() * 9000 + 1000)}`,
    groups,
    flat: groups.flatMap((g) => g.items),
  };
}

// ---------------- contratos ----------------

export function defaultContract(player: MatchPlayer): PlayerContract {
  const rnd = hash(`${player.id}-contract`);
  const overall = playerOverall(player);
  const gamesTotal = 20;
  return {
    gamesTotal,
    gamesLeft: 6 + Math.floor(rnd() * 15),
    salary: Math.round((overall * overall) / 12) * 5,
    matches: Math.floor(rnd() * 40),
  };
}

export type ContractMap = Record<string, PlayerContract>;

export function loadContracts(squad: MatchPlayer[]): ContractMap {
  let stored: ContractMap = {};
  if (typeof window !== "undefined") {
    try {
      stored = JSON.parse(window.localStorage.getItem(CONTRACT_KEY) ?? "{}") as ContractMap;
    } catch {
      stored = {};
    }
  }
  const map: ContractMap = {};
  for (const p of squad) map[p.id] = stored[p.id] ?? defaultContract(p);
  return map;
}

export function saveContracts(map: ContractMap) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONTRACT_KEY, JSON.stringify(map));
  } catch {
    /* storage cheio */
  }
}

export const RENEWAL_OPTIONS = [
  { games: 10, label: "+10 jogos" },
  { games: 25, label: "+25 jogos" },
] as const;

/** Custo de renovação: salário × jogos × fator de escassez. */
export function renewalCost(contract: PlayerContract, games: number) {
  return Math.round(contract.salary * games * 0.9);
}

export function attrColor(value: number) {
  if (value >= 80) return "bg-emerald-500";
  if (value >= 70) return "bg-sky-500";
  if (value >= 60) return "bg-amber-500";
  return "bg-red-500";
}

/**
 * Consome 1 partida do contrato dos atletas utilizados (titulares + reservas
 * que entraram) e persiste o resultado.
 */
export function consumeContractGames(playerIds: string[], squad: MatchPlayer[]): ContractMap {
  const map = loadContracts(squad);
  for (const id of playerIds) {
    const contract = map[id];
    if (!contract) continue;
    map[id] = {
      ...contract,
      gamesLeft: Math.max(0, contract.gamesLeft - 1),
      matches: contract.matches + 1,
    };
  }
  saveContracts(map);
  return map;
}
