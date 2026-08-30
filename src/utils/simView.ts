// Adaptador de apresentação: converte estados de partida (engine do save / X1 do servidor)
// no formato MatchSim consumido pelo visualizador 2D.
import type { MatchEvent, Player, Position } from "@/lib/game/types";
import type { BallZone, MatchEventKind, MatchPlayer, MatchSim, MatchTeam } from "@/utils/matchEngine";

const GROUP_BY_POSITION: Record<Position, MatchPlayer["group"]> = {
  GOL: "GK",
  ZAG: "DEF",
  LAT: "DEF",
  MEI: "MID",
  ATA: "ATK",
};

const ORDER: MatchPlayer["group"][] = ["GK", "DEF", "MID", "ATK"];

function toMatchPlayer(p: Player): MatchPlayer {
  return {
    id: p.id,
    name: p.name,
    group: GROUP_BY_POSITION[p.position] ?? "MID",
    finishing: p.attributes.finishing,
    passing: p.attributes.passing,
    defending: p.attributes.defending,
    stamina: p.stamina,
  };
}

/** Seleciona 11 titulares plausíveis (1 GK, 4 DEF, 4 MID, 2 ATK) para o desenho da formação. */
function pickStarters(squad: Player[]): MatchPlayer[] {
  const pool = squad.map(toMatchPlayer);
  const need: Record<MatchPlayer["group"], number> = { GK: 1, DEF: 4, MID: 4, ATK: 2 };
  const starters: MatchPlayer[] = [];
  for (const group of ORDER) {
    const line = pool
      .filter((p) => p.group === group)
      .sort((a, b) => b.defending + b.passing + b.finishing - (a.defending + a.passing + a.finishing))
      .slice(0, need[group]);
    starters.push(...line);
  }
  for (const p of pool) {
    if (starters.length >= 11) break;
    if (!starters.some((s) => s.id === p.id)) starters.push(p);
  }
  return starters.slice(0, 11);
}

const KIND_BY_TYPE: Partial<Record<MatchEvent["type"], MatchEventKind>> = {
  gol: "gol",
  defesa: "defesa",
  chance: "defesa",
  falta: "falta",
};

function toTeam(name: string, badge: string, squad: Player[]): MatchTeam {
  return {
    id: name,
    name,
    badge,
    posture: "equilibrada",
    starters: pickStarters(squad),
    bench: [],
    subsUsed: 0,
  };
}

interface Side {
  name: string;
  score: number;
  shots: number;
  possession: number;
}

/** Constrói um MatchSim somente para visualização (não é usado para simular nada). */
export function toSimView(input: {
  minute: number;
  finished: boolean;
  home: Side;
  away: Side;
  homeSquad: Player[];
  awaySquad: Player[];
  events: MatchEvent[];
}): MatchSim {
  const events = input.events.map((e, i) => ({
    id: `${i}-${e.minute}-${e.type}`,
    minute: e.minute,
    side: e.side,
    kind: KIND_BY_TYPE[e.type] ?? ("info" as MatchEventKind),
    text: e.text,
  }));
  const ballZone: BallZone =
    input.home.possession > 56 ? "away-third" : input.home.possession < 44 ? "home-third" : "midfield";
  return {
    minute: input.minute,
    finished: input.finished,
    home: toTeam(input.home.name, input.home.name.slice(0, 2).toUpperCase(), input.homeSquad),
    away: toTeam(input.away.name, input.away.name.slice(0, 2).toUpperCase(), input.awaySquad),
    score: { home: input.home.score, away: input.away.score },
    shots: { home: input.home.shots, away: input.away.shots },
    possession: { home: input.home.possession, away: input.away.possession },
    ballZone,
    events,
  };
}
