/**
 * Match Engine (estilo Brasfoot/FM) — simulação minuto a minuto 1..90.
 *
 * Fórmulas (ver TASK):
 *   Power_Mid      = Midfield_Attr + Tactical_Bonus + RNG(1,20) - Fatigue_Penalty
 *   Attack_Power   = Finishing_Attr + Positional_Bonus + RNG(1,25)
 *   Defense_Power  = GK_Defending  + Defense_Bonus    + RNG(1,25)
 *   Attack > Defense                  -> GOL
 *   |Attack - Defense| <= 6           -> DEFESAÇA / trave (chance clara)
 *
 * Stamina: começa em 100, cai 0.7/min (1.1/min em pressão/ultra-ofensivo).
 * Abaixo de 50 os atributos sofrem debuff proporcional (até -20%).
 */

import { matchupChance } from "./coach";
import { getFormation } from "./formations";
import { getRole, roleMod, type PlayerRoleId } from "./playerRoles";
import {
  instructionEffects,
  timeWastingChanceMul,
  type InstructionEffects,
  type TeamInstructions,
} from "./teamInstructions";

export type MatchPosture = "retranca" | "equilibrada" | "ofensiva" | "contra-ataque";

export type MatchPositionGroup = "GK" | "DEF" | "MID" | "ATK";

export interface MatchPlayer {
  id: string;
  name: string;
  group: MatchPositionGroup;
  finishing: number;
  passing: number;
  defending: number;
  stamina: number; // 0-100
  /** força exibida na aba Elenco */
  overall?: number | undefined;
  age?: number | undefined;
  /** posição de origem (GOL, ZAG, LAT, MEI, ATA) */
  position?: string | undefined;
  /** Função tática individual (estilo FM). */
  role?: PlayerRoleId | undefined;
  /** Liderança / experiência (capitão). */
  leadership?: number | undefined;
  /** Qualidade de cruzamento (escanteios). */
  crossing?: number | undefined;
  /** Chute/curva em bolas paradas. */
  setPiece?: number | undefined;
  /** Sigla da vaga ocupada na formação (ZAG, LD, VOL...). */
  slotTag?: string | undefined;
  /** Pé dominante. */
  foot?: "D" | "E" | undefined;
}

export interface MatchTeam {
  id: string;
  name: string;
  badge: string; // emoji/inicial usada no escudo
  posture: MatchPosture;
  starters: MatchPlayer[]; // 11
  bench: MatchPlayer[];
  subsUsed: number;
  /** Formação escolhida (sem ela vale o 4-4-2). */
  formation?: string | undefined;
  /** Instruções da equipe (estratégia, geral, ataque, defesa, bolas paradas). */
  instructions?: TeamInstructions | undefined;
}

export type MatchEventKind = "gol" | "defesa" | "falta" | "substituicao" | "info";

/** Como o lance foi construído: a animação encena exatamente isto. */
export interface EventPlay {
  /** ids dos jogadores na ordem dos passes; o último finaliza */
  chain: string[];
  channel: "esquerda" | "centro" | "direita";
  long: boolean;
  defenderId?: string | undefined;
}

export interface LiveEvent {
  play?: EventPlay;
  id: string;
  minute: number;
  side: "home" | "away" | "neutral";
  kind: MatchEventKind;
  text: string;
}

export type BallZone = "home-third" | "midfield" | "away-third";

export interface MatchSim {
  minute: number;
  finished: boolean;
  home: MatchTeam;
  away: MatchTeam;
  score: { home: number; away: number };
  shots: { home: number; away: number };
  possession: { home: number; away: number };
  ballZone: BallZone;
  events: LiveEvent[];
}

// ---------------- bônus táticos ----------------

const POSTURE: Record<
  MatchPosture,
  { mid: number; atk: number; def: number; drain: number; label: string }
> = {
  retranca: { mid: -6, atk: -8, def: 14, drain: 0.7, label: "Ultra-Defensiva (Retranca)" },
  equilibrada: { mid: 0, atk: 0, def: 0, drain: 0.7, label: "Equilibrada" },
  ofensiva: { mid: 8, atk: 12, def: -10, drain: 1.1, label: "Ofensiva" },
  "contra-ataque": { mid: -3, atk: 4, def: 8, drain: 0.7, label: "Contra-Ataque" },
};

export const POSTURE_OPTIONS = (Object.keys(POSTURE) as MatchPosture[]).map((value) => ({
  value,
  label: POSTURE[value].label,
}));

/** Contra-ataque contra time totalmente ofensivo: bônus na posse recuperada. */
function counterBonus(mine: MatchPosture, theirs: MatchPosture) {
  return mine === "contra-ataque" && theirs === "ofensiva" ? 8 : 0;
}

// ---------------- calibragem, formação e mando ----------------

/** Chance base de uma chegada virar gol; calibrada para cerca de 2,7 gols por jogo. */
const GOAL_BASE = 0.153;
const HOME_CHANCE = 1.05;
const HOME_POWER = 2;
/** Volume de chances criadas e cedidas por postura: atacar mais também expõe mais. */
const POSTURE_PACE: Record<MatchPosture, { own: number; conceded: number }> = {
  retranca: { own: 0.6, conceded: 0.95 },
  equilibrada: { own: 1, conceded: 1 },
  ofensiva: { own: 1.3, conceded: 1.1 },
  "contra-ataque": { own: 0.8, conceded: 0.95 },
};
/** Peso da postura na força de cada finalização. */
const POSTURE_WEIGHT = 0.4;

/** Compara a formação com o 4-4-2: mais meias dão posse, mais atacantes dão chances, mais defensores protegem. */
export function formationEffects(team: MatchTeam) {
  const slots = getFormation(team.formation).slots;
  const count = (group: MatchPositionGroup) => slots.filter((s) => s.group === group).length;
  return {
    mid: (count("MID") - 4) * 3,
    chance: 1 + (count("ATK") - 2) * 0.12,
    def: (count("DEF") - 4) * 5,
  };
}

// ---------------- construção da jogada ----------------

/** Sorteio em que quem tem o atributo melhor é escolhido com mais frequência. */
function weighted(pool: MatchPlayer[], score: (p: MatchPlayer) => number) {
  const weights = pool.map((p) => Math.max(1, score(p) - 35) ** 2);
  let roll = Math.random() * weights.reduce((n, w) => n + w, 0);
  return pool[weights.findIndex((w) => (roll -= w) <= 0)] ?? pool[0]!;
}

function buildMove(atk: MatchTeam, def: MatchTeam, finisher: MatchPlayer) {
  const long = atk.posture === "contra-ataque" || atk.posture === "retranca";
  const width = atk.instructions?.general.width ?? "normal";
  const wide = Math.random() < (width === "largo" ? 0.85 : width === "estreito" ? 0.2 : 0.55);
  const channel: EventPlay["channel"] = !wide
    ? "centro"
    : Math.random() < 0.5
      ? "esquerda"
      : "direita";
  const passers: MatchPlayer[] = [];
  for (const group of long ? (["DEF"] as const) : (["DEF", "MID", "MID"] as const)) {
    const pool = atk.starters.filter(
      (p) => p.group === group && p !== finisher && !passers.includes(p),
    );
    if (pool.length) passers.push(weighted(pool, (p) => p.passing));
  }
  const backs = def.starters.filter((p) => p.group === "DEF");
  return {
    passing: passers.reduce((n, p) => n + p.passing, 0) / Math.max(1, passers.length),
    play: {
      chain: [...passers, finisher].map((p) => p.id),
      channel,
      long,
      defenderId: backs.length ? weighted(backs, (p) => p.defending).id : undefined,
    } satisfies EventPlay,
  };
}

// ---------------- stamina / debuff ----------------

/** Abaixo de 50 de stamina, performance cai proporcionalmente (até -20%). */
export function staminaFactor(stamina: number) {
  if (stamina >= 50) return 1;
  const lack = Math.max(0, 50 - Math.max(0, stamina)) / 50; // 0..1
  return 1 - lack * 0.2;
}

function eff(value: number, stamina: number) {
  return value * staminaFactor(stamina);
}

/** Atributo efetivo: base x função tática x fôlego. */
function attr(p: MatchPlayer, key: "finishing" | "passing" | "defending") {
  return eff(p[key] * roleMod(p.group, p.role, key), p.stamina);
}

function avgBy(
  team: MatchTeam,
  groups: MatchPositionGroup[],
  key: "finishing" | "passing" | "defending",
) {
  const pool = team.starters.filter((p) => groups.includes(p.group));
  if (pool.length === 0) return 45;
  return pool.reduce((sum, p) => sum + attr(p, key), 0) / pool.length;
}

function hasRole(team: MatchTeam, id: PlayerRoleId) {
  return team.starters.some((p) => p.role === id);
}

/**
 * Sinergias de função: through-balls (Organizador Avançado + Finalizador) e
 * duelos de corredor (Lateral Atacante exposto contra Extremo veloz).
 */
function roleSynergy(atk: MatchTeam, def: MatchTeam) {
  let chance = 1;
  let power = 0;
  if (hasRole(atk, "atk-finalizador") && hasRole(atk, "mid-organizador-avancado")) {
    chance *= 1.15; // bola em profundidade para o finalizador
    power += 3;
  }
  if (hasRole(atk, "mid-extremo") && hasRole(def, "def-lateral-atacante")) {
    chance *= 1.18; // 1v1 nas costas do lateral adiantado
    power += 4;
  }
  return { chance, power };
}

function fatiguePenalty(team: MatchTeam) {
  const pool = team.starters.filter((p) => p.group === "MID");
  const list = pool.length ? pool : team.starters;
  const avg = list.reduce((s, p) => s + p.stamina, 0) / list.length;
  return Math.max(0, (100 - avg) * 0.15); // até ~13 pontos de penalidade
}

function keeper(team: MatchTeam) {
  return team.starters.find((p) => p.group === "GK") ?? null;
}

const rng = (min: number, max: number) => min + Math.random() * (max - min);

// ---------------- narração ----------------

const MOVES = [
  "chute rasteiro no canto direito",
  "cabeçada firme no primeiro pau",
  "finalização de fora da área",
  "toque na saída do goleiro",
  "bomba de canhota no ângulo",
  "cruzamento rasteiro e chute de primeira",
];

const BUILDUP: Record<MatchPosture, string> = {
  retranca: "Bola recuperada atrás e lançamento longo",
  equilibrada: "Troca de passes no meio e infiltração",
  ofensiva: "Pressão alta, roubada no campo adversário",
  "contra-ataque": "Contra-ataque veloz",
};

let seq = 0;
function evt(
  minute: number,
  side: LiveEvent["side"],
  kind: MatchEventKind,
  text: string,
): LiveEvent {
  seq += 1;
  return { id: `${minute}-${kind}-${seq}`, minute, side, kind, text };
}

// ---------------- ciclo de vida ----------------

export function createMatchSim(home: MatchTeam, away: MatchTeam): MatchSim {
  return {
    minute: 0,
    finished: false,
    home,
    away,
    score: { home: 0, away: 0 },
    shots: { home: 0, away: 0 },
    possession: { home: 50, away: 50 },
    ballZone: "midfield",
    events: [evt(0, "neutral", "info", "Bola rolando! Times perfilados no gramado.")],
  };
}

function drain(team: MatchTeam, fx: InstructionEffects): MatchTeam {
  const rate = POSTURE[team.posture].drain * fx.drain;
  return {
    ...team,
    starters: team.starters.map((p) => ({
      ...p,
      stamina: Math.max(5, p.stamina - rate * getRole(p.group, p.role).stamina),
    })),
  };
}

/** Substituição rápida: entra o reserva com stamina cheia na mesma posição. */
export function substitute(team: MatchTeam, outId: string, inId: string): MatchTeam {
  if (team.subsUsed >= 5) return team;
  const outIdx = team.starters.findIndex((p) => p.id === outId);
  const inIdx = team.bench.findIndex((p) => p.id === inId);
  if (outIdx < 0 || inIdx < 0) return team;
  const starters = [...team.starters];
  const bench = [...team.bench];
  const outPlayer = starters[outIdx]!;
  const inPlayer = { ...bench[inIdx]!, stamina: 100, group: outPlayer.group, slotTag: outPlayer.slotTag };
  starters[outIdx] = inPlayer;
  bench.splice(inIdx, 1);
  return { ...team, starters, bench, subsUsed: team.subsUsed + 1 };
}

/** Avança 1 minuto aplicando as posturas atuais (podem mudar durante o jogo). */
export function simulateMinute(sim: MatchSim): MatchSim {
  if (sim.finished) return sim;

  const minute = sim.minute + 1;
  const homeFx = instructionEffects(sim.home.instructions);
  const awayFx = instructionEffects(sim.away.instructions);
  const fxOf = (key: "home" | "away") => (key === "home" ? homeFx : awayFx);
  const home = drain(sim.home, homeFx);
  const away = drain(sim.away, awayFx);
  const events: LiveEvent[] = [];

  // Cera nos últimos 20 minutos: o time que lidera reduz o volume de eventos.
  const wasting = Math.min(
    timeWastingChanceMul(sim.home.instructions, minute, sim.score.home - sim.score.away),
    timeWastingChanceMul(sim.away.instructions, minute, sim.score.away - sim.score.home),
  );

  // ---- duelo de meio-campo (posse) ----
  const midHome =
    avgBy(home, ["MID"], "passing") +
    POSTURE[home.posture].mid +
    formationEffects(home).mid +
    homeFx.mid +
    rng(1, 20) -
    fatiguePenalty(home);
  const midAway =
    avgBy(away, ["MID"], "passing") +
    POSTURE[away.posture].mid +
    formationEffects(away).mid +
    awayFx.mid +
    rng(1, 20) -
    fatiguePenalty(away);

  const share = Math.max(28, Math.min(72, Math.round((midHome / (midHome + midAway)) * 100)));
  const attackerKey: "home" | "away" = midHome >= midAway ? "home" : "away";

  const next: MatchSim = {
    ...sim,
    minute,
    home,
    away,
    possession: { home: share, away: 100 - share },
    ballZone: attackerKey === "home" ? "away-third" : "home-third",
    score: { ...sim.score },
    shots: { ...sim.shots },
    events: sim.events,
  };

  // ---- chances do minuto: cada lado pode chegar, ponderado pela posse ----
  for (const key of ["home", "away"] as const) {
    const atkTeam = key === "home" ? home : away;
    const defTeam = key === "home" ? away : home;
    const own = key === "home" ? share : 100 - share;
    const atkFx = fxOf(key);
    const defFx = fxOf(key === "home" ? "away" : "home");
    const defOpen =
      defTeam.posture === "ofensiva" ||
      defTeam.instructions?.general.mentality === "atacante" ||
      defTeam.instructions?.general.mentality === "muito-ofensivo";
    const counter = counterBonus(atkTeam.posture, defTeam.posture) + (defOpen ? atkFx.counter : 0);
    const synergy = roleSynergy(atkTeam, defTeam);
    // contra-ataque contra time aberto gera mais chegadas limpas
    const pressure =
      (0.05 + own / 1200) *
      POSTURE_PACE[atkTeam.posture].own *
      POSTURE_PACE[defTeam.posture].conceded *
      formationEffects(atkTeam).chance *
      matchupChance(atkTeam, defTeam) *
      (key === "home" ? HOME_CHANCE : 1) *
      (counter > 0 ? 1.2 : 1) *
      synergy.chance *
      atkFx.chance *
      (2 - defFx.tackle) *
      wasting;
    if (Math.random() >= pressure) continue;

    const finisherPool = atkTeam.starters.filter((p) => p.group === "ATK" || p.group === "MID");
    const finisher =
      finisherPool.sort((a, b) => attr(b, "finishing") - attr(a, "finishing"))[
        Math.floor(Math.random() * Math.min(3, finisherPool.length))
      ] ?? atkTeam.starters[0]!;

    const { passing, play } = buildMove(atkTeam, defTeam, finisher);

    const attackPower =
      (attr(finisher, "finishing") +
        POSTURE[atkTeam.posture].atk * POSTURE_WEIGHT +
        atkFx.atk +
        counter +
        synergy.power) *
        atkFx.conversion +
      (passing - 65) * 0.15 +
      (key === "home" ? HOME_POWER : 0) +
      rng(1, 25);

    const gk = keeper(defTeam);
    const defensePower =
      (gk ? attr(gk, "defending") : 45) +
      avgBy(defTeam, ["DEF"], "defending") * 0.4 +
      4 + // organização defensiva do bloco
      POSTURE[defTeam.posture].def * POSTURE_WEIGHT +
      defFx.def +
      formationEffects(defTeam).def +
      rng(1, 25);

    const move = MOVES[Math.floor(Math.random() * MOVES.length)]!;
    const buildup = BUILDUP[atkTeam.posture];
    next.shots[key] += 1;
    next.ballZone = key === "home" ? "away-third" : "home-third";

    // a diferença de força muda a probabilidade, sem tornar o gol certo
    const goalChance = Math.min(
      0.4,
      Math.max(0.02, GOAL_BASE * Math.exp((attackPower - defensePower) / 35)),
    );
    const roll = Math.random();
    if (roll < goalChance) {
      next.score[key] += 1;
      events.push(
        evt(
          minute,
          key,
          "gol",
          `${buildup}! ${finisher.name} solta o ${move}... GOL do ${atkTeam.name}!`,
        ),
      );
    } else if (roll < goalChance + 0.35) {
      events.push(
        evt(
          minute,
          key,
          "defesa",
          `${buildup}. ${finisher.name} tenta o ${move}, mas ${gk?.name ?? "o goleiro"} salva — DEFESAÇA!`,
        ),
      );
    } else {
      // Desarmes agressivos param a jogada, mas cobram cartão com mais frequência.
      const card = Math.random() < 0.18 * defFx.foul;
      events.push(
        evt(
          minute,
          key,
          "falta",
          card
            ? `${buildup}, mas a defesa do ${defTeam.name} chega dura na bola — falta e cartão amarelo.`
            : `${buildup}, porém a defesa do ${defTeam.name} intercepta e o árbitro marca a falta.`,
        ),
      );
    }
    // anexa a construção ao lance e conta quem tocou na bola
    const made = events[events.length - 1]!;
    made.play = play;
    const names = play.chain
      .map((id) => atkTeam.starters.find((p) => p.id === id)?.name)
      .filter(Boolean);
    const lane = play.channel === "centro" ? "pelo meio" : `pela ${play.channel}`;
    made.text = `${names.slice(0, -1).join(" → ")} ${lane}. ${made.text}`;
  }

  if (minute === 45) events.push(evt(minute, "neutral", "info", "Fim do primeiro tempo."));
  if (minute >= 90) {
    events.push(evt(minute, "neutral", "info", "Fim de jogo! Apito final do árbitro."));
    next.finished = true;
  }

  next.events = [...sim.events, ...events];
  return next;
}

export function pushSubEvent(
  sim: MatchSim,
  side: "home" | "away",
  outName: string,
  inName: string,
): MatchSim {
  return {
    ...sim,
    events: [
      ...sim.events,
      evt(sim.minute, side, "substituicao", `Substituição: sai ${outName}, entra ${inName}.`),
    ],
  };
}
