/**
 * Configuração tática persistida do clube (formação, titulares, banco, funções
 * e instruções). É a fonte de verdade carregada por qualquer modo de partida.
 */

import type { Player } from "@/lib/game/types";
import { DEFAULT_FORMATION, getFormation, tagPosition, type FormationId } from "./formations";
import type { MatchPlayer, MatchPosture, MatchTeam } from "./matchEngine";
import type { PlayerRoleId } from "./playerRoles";
import { DEFAULT_INSTRUCTIONS, loadInstructions, type TeamInstructions } from "./teamInstructions";

const SQUAD_KEY = "fnft:club-squad:v1";
const SETUP_KEY = "fnft:club-tactic:v2"; // v2: escalação refeita respeitando posições

export interface ClubTacticSetup {
  formation: FormationId;
  /** 11 ids na ordem das vagas da formação. */
  starters: string[];
  /** Reservas na ordem do banco. */
  bench: string[];
}

export interface ClubTacticState {
  squad: MatchPlayer[];
  setup: ClubTacticSetup;
  instructions: TeamInstructions;
}

function isBrowser() {
  return typeof window !== "undefined";
}

const GROUPS = { GOL: "GK", ZAG: "DEF", LAT: "DEF", MEI: "MID", ATA: "ATK" } as const;

/** O elenco da aba Elenco é o que joga. Só as funções escolhidas vêm do armazenamento tático. */
export function loadSquad(players: Player[]): MatchPlayer[] {
  const roles = new Map<string, MatchPlayer["role"]>();
  if (isBrowser()) {
    try {
      const saved = JSON.parse(window.localStorage.getItem(SQUAD_KEY) ?? "[]") as MatchPlayer[];
      for (const p of saved) if (p.role) roles.set(p.id, p.role);
    } catch {
      /* ignora storage corrompido */
    }
  }
  return [...players]
    .sort((a, b) => b.overall - a.overall)
    .map((p) => ({
      id: p.id,
      name: p.name,
      group: GROUPS[p.position],
      finishing: p.attributes.finishing,
      passing: p.attributes.passing,
      defending: p.attributes.defending,
      stamina: p.stamina,
      overall: p.overall,
      age: p.age,
      position: p.position,
      role: roles.get(p.id),
    }));
}

export function saveSquad(squad: MatchPlayer[]) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(SQUAD_KEY, JSON.stringify(squad));
  } catch {
    /* storage cheio */
  }
}

export function defaultSetup(squad: MatchPlayer[]): ClubTacticSetup {
  const formation = getFormation(DEFAULT_FORMATION);
  const pool = [...squad];
  const starters: string[] = [];
  for (const slot of formation.slots) {
    const exact = pool.findIndex((p) => p.position === tagPosition(slot.tag));
    const idx = exact >= 0 ? exact : pool.findIndex((p) => p.group === slot.group);
    const pick = idx >= 0 ? pool.splice(idx, 1)[0] : pool.shift();
    starters.push(pick ? pick.id : "");
  }
  return { formation: formation.id, starters, bench: pool.map((p) => p.id) };
}

export function loadSetup(squad: MatchPlayer[]): ClubTacticSetup {
  if (isBrowser()) {
    try {
      const raw = window.localStorage.getItem(SETUP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ClubTacticSetup;
        const ids = new Set(squad.map((p) => p.id));
        const starters = (parsed.starters ?? []).filter((id) => ids.has(id));
        if (starters.length === 11) {
          const used = new Set(starters);
          const bench = [
            ...(parsed.bench ?? []).filter((id) => ids.has(id) && !used.has(id)),
            ...squad
              .filter((p) => !used.has(p.id) && !(parsed.bench ?? []).includes(p.id))
              .map((p) => p.id),
          ];
          return { formation: getFormation(parsed.formation).id, starters, bench };
        }
      }
    } catch {
      /* ignora */
    }
  }
  return defaultSetup(squad);
}

export function saveSetup(setup: ClubTacticSetup) {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(SETUP_KEY, JSON.stringify(setup));
  } catch {
    /* storage cheio */
  }
}

export function loadClubTactics(players: Player[]): ClubTacticState {
  const squad = loadSquad(players);
  return { squad, setup: loadSetup(squad), instructions: loadInstructions() };
}

/** Número da camisa estável (ordem do elenco). */
export function shirtNumber(squad: MatchPlayer[], id: string) {
  const i = squad.findIndex((p) => p.id === id);
  return i < 0 ? 0 : i + 1;
}

export function playerOverall(p: MatchPlayer) {
  if (p.overall !== undefined) return p.overall;
  return Math.round((p.finishing + p.passing + p.defending) / 3);
}

export function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]![0]}. ${parts[parts.length - 1]}`;
}

export interface BuildTeamOptions {
  id?: string;
  name?: string;
  badge?: string;
  posture?: MatchPosture;
}

/**
 * Monta o `MatchTeam` do clube a partir da tática salva.
 * Usado por todos os modos de partida como estado inicial.
 */
export function buildClubTeam(state: ClubTacticState, opts: BuildTeamOptions = {}): MatchTeam {
  const byId = new Map(state.squad.map((p) => [p.id, p]));
  const slots = getFormation(state.setup.formation).slots;
  const starters = state.setup.starters
    .map((id) => byId.get(id))
    .filter((p): p is MatchPlayer => !!p)
    .map((p, i) => ({ ...p, slotTag: slots[i]?.tag }));
  const bench = state.setup.bench
    .map((id) => byId.get(id))
    .filter((p): p is MatchPlayer => !!p)
    .map((p) => ({ ...p }));

  return {
    id: opts.id ?? "club",
    name: opts.name ?? "Meu Clube",
    badge: opts.badge ?? "MC",
    formation: state.setup.formation,
    posture: opts.posture ?? "equilibrada",
    subsUsed: 0,
    instructions: state.instructions ?? DEFAULT_INSTRUCTIONS,
    starters,
    bench,
  };
}

export function setPlayerRole(squad: MatchPlayer[], id: string, role: PlayerRoleId) {
  return squad.map((p) => (p.id === id ? { ...p, role } : p));
}
