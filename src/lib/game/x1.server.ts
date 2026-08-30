// ETAPA 3 — máquina de estado autoritativa do X1.
// Toda a simulação roda aqui. O cliente só envia comandos e lê sincronizações.
// (MVP: registro em memória do worker. Em produção: Durable Object por match_id.)

import { createMatch, simulateMinute, type LiveMatchState } from "./engine";
import type { Club, MatchEvent, Posture, Tactic } from "./types";

export const MINUTE_MS = 400;
export const COMMAND_COOLDOWN_MS = 800;
export const MAX_SUBSTITUTIONS = 3;
export const X1_FEE_RATE = 0.05;

export const POSTURES: readonly Posture[] = [
  "retranca",
  "contra-ataque",
  "equilibrio",
  "ofensivo",
  "pressao-alta",
];
export const FORMATIONS: readonly Tactic["formation"][] = ["4-4-2", "4-3-3", "5-3-2", "3-5-2"];

export type X1Command =
  | { type: "SET_POSTURE"; posture: Posture }
  | { type: "SET_FORMATION"; formation: Tactic["formation"] }
  | { type: "SET_INTENSITY"; intensity: number }
  | { type: "SUBSTITUTE"; outPlayerId: string; inPlayerId: string };

interface Runtime {
  id: string;
  sessionToken: string;
  stake: number;
  kickoffAt: number;
  seq: number;
  minute: number;
  state: LiveMatchState;
  home: Club;
  away: Club;
  substitutions: number;
  lastCommandAt: number;
  settled: boolean;
}

const matches = new Map<string, Runtime>();

/** View pública: sem seed, sem elencos, sem nada que permita prever a simulação. */
export interface X1PublicState {
  matchId: string;
  seq: number;
  minute: number;
  finished: boolean;
  home: { name: string; score: number; shots: number; possession: number };
  away: { name: string; score: number; shots: number; possession: number };
  events: MatchEvent[];
  tactic: Tactic;
  substitutionsUsed: number;
  stake: number;
  settlement: { result: "win" | "loss" | "draw"; payout: number; fee: number } | null;
}

function publicState(rt: Runtime): X1PublicState {
  return {
    matchId: rt.id,
    seq: rt.seq,
    minute: rt.state.minute,
    finished: rt.state.finished,
    home: { ...rt.state.home },
    away: { ...rt.state.away },
    events: rt.state.events,
    tactic: rt.home.tactic,
    substitutionsUsed: rt.substitutions,
    stake: rt.stake,
    settlement: rt.state.finished ? settlementOf(rt) : null,
  };
}

function settlementOf(rt: Runtime) {
  const { score: h } = rt.state.home;
  const { score: a } = rt.state.away;
  const result = h > a ? "win" : h < a ? "loss" : "draw";
  const pot = rt.stake * 2;
  const fee = result === "win" ? Math.round(pot * X1_FEE_RATE) : 0;
  const payout = result === "win" ? pot - fee : result === "draw" ? rt.stake : 0;
  return { result, payout, fee } as const;
}

function requireMatch(matchId: string, sessionToken: string): Runtime {
  const rt = matches.get(matchId);
  if (!rt) throw new Error("MATCH_NOT_FOUND");
  if (rt.sessionToken !== sessionToken) throw new Error("UNAUTHORIZED");
  return rt;
}

/** Cria a partida e trava o escrow no registro autoritativo. */
export function openMatch(input: { home: Club; away: Club; stake: number }): {
  matchId: string;
  sessionToken: string;
  state: X1PublicState;
} {
  const id = crypto.randomUUID();
  const sessionToken = crypto.randomUUID();
  const rt: Runtime = {
    id,
    sessionToken,
    stake: input.stake,
    kickoffAt: Date.now(),
    seq: 0,
    minute: 0,
    state: createMatch(input.home, input.away, `${id}:${input.stake}`),
    home: input.home,
    away: input.away,
    substitutions: 0,
    lastCommandAt: 0,
    settled: false,
  };
  matches.set(id, rt);
  // limpeza simples de partidas antigas
  for (const [key, old] of matches) {
    if (Date.now() - old.kickoffAt > 30 * 60_000) matches.delete(key);
  }
  return { matchId: id, sessionToken, state: publicState(rt) };
}

/** IA do adversário: reage ao placar a partir dos 55 minutos. */
function aiAdjust(rt: Runtime) {
  if (rt.state.minute < 55) return;
  const diff = rt.state.away.score - rt.state.home.score;
  const posture: Posture = diff < 0 ? "ofensivo" : diff > 0 ? "retranca" : rt.away.tactic.posture;
  if (posture !== rt.away.tactic.posture) {
    rt.away = { ...rt.away, tactic: { ...rt.away.tactic, posture } };
  }
}

/**
 * Sincroniza pelo relógio DO SERVIDOR: o minuto alvo vem de kickoffAt,
 * então chamadas repetidas não aceleram nem atrasam a partida (idempotente).
 */
export function syncMatch(matchId: string, sessionToken: string): X1PublicState {
  const rt = requireMatch(matchId, sessionToken);
  const target = Math.min(90, Math.floor((Date.now() - rt.kickoffAt) / MINUTE_MS));
  while (!rt.state.finished && rt.state.minute < target) {
    aiAdjust(rt);
    rt.state = simulateMinute(rt.state, rt.home.tactic, rt.away.tactic);
    rt.seq += 1;
  }
  return publicState(rt);
}

/** Aplica um comando tático validado; vale a partir do minuto seguinte. */
export function applyCommand(
  matchId: string,
  sessionToken: string,
  command: X1Command,
): { accepted: true; appliesAtMinute: number; state: X1PublicState } | { accepted: false; reason: string } {
  const rt = requireMatch(matchId, sessionToken);
  if (rt.state.finished) return { accepted: false, reason: "match_finished" };
  const now = Date.now();
  if (now - rt.lastCommandAt < COMMAND_COOLDOWN_MS) return { accepted: false, reason: "rate_limited" };

  switch (command.type) {
    case "SET_POSTURE": {
      if (!POSTURES.includes(command.posture)) return { accepted: false, reason: "invalid_posture" };
      rt.home = { ...rt.home, tactic: { ...rt.home.tactic, posture: command.posture } };
      break;
    }
    case "SET_FORMATION": {
      if (!FORMATIONS.includes(command.formation)) return { accepted: false, reason: "invalid_formation" };
      rt.home = { ...rt.home, tactic: { ...rt.home.tactic, formation: command.formation } };
      break;
    }
    case "SET_INTENSITY": {
      const i = Math.trunc(command.intensity);
      if (!Number.isFinite(i) || i < 1 || i > 10) return { accepted: false, reason: "invalid_intensity" };
      rt.home = { ...rt.home, tactic: { ...rt.home.tactic, intensity: i } };
      break;
    }
    case "SUBSTITUTE": {
      if (rt.substitutions >= MAX_SUBSTITUTIONS) return { accepted: false, reason: "no_substitutions_left" };
      const squad = rt.state.sides.home.squad;
      const out = squad.find((p) => p.id === command.outPlayerId);
      const incoming = rt.home.squad.find((p) => p.id === command.inPlayerId);
      if (!out || !incoming || out.id === incoming.id) return { accepted: false, reason: "invalid_players" };
      if (squad.some((p) => p.id === incoming.id)) return { accepted: false, reason: "player_already_on_pitch" };
      rt.state = {
        ...rt.state,
        sides: {
          ...rt.state.sides,
          home: {
            ...rt.state.sides.home,
            squad: squad.map((p) => (p.id === out.id ? { ...incoming } : p)),
          },
        },
        events: [
          ...rt.state.events,
          {
            minute: rt.state.minute,
            side: "home",
            type: "info",
            text: `Minuto ${rt.state.minute}: substituição — sai ${out.name}, entra ${incoming.name}.`,
          },
        ],
      };
      rt.substitutions += 1;
      break;
    }
    default:
      return { accepted: false, reason: "unknown_command" };
  }

  rt.lastCommandAt = now;
  rt.seq += 1;
  return { accepted: true, appliesAtMinute: rt.state.minute + 1, state: publicState(rt) };
}

/** Liquidação idempotente: só o servidor decide o pagamento, e só uma vez. */
export function closeMatch(matchId: string, sessionToken: string) {
  const rt = requireMatch(matchId, sessionToken);
  if (!rt.state.finished) throw new Error("MATCH_IN_PROGRESS");
  const settlement = settlementOf(rt);
  const alreadySettled = rt.settled;
  rt.settled = true;
  return { ...settlement, alreadySettled, score: `${rt.state.home.score}-${rt.state.away.score}`, opponent: rt.away.name };
}
