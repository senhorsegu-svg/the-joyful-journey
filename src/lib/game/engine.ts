import type { Club, MatchEvent, MatchState, Player, Posture, Tactic } from "./types";

/** Vantagem tática: chave vence a coluna (pedra-papel-tesoura ampliado). */
const COUNTER: Record<Posture, Posture[]> = {
  retranca: ["pressao-alta", "ofensivo"],
  "contra-ataque": ["pressao-alta", "ofensivo"],
  "pressao-alta": ["equilibrio", "retranca"],
  ofensivo: ["retranca", "equilibrio"],
  equilibrio: ["contra-ataque"],
};

const POSTURE_WEIGHTS: Record<Posture, { atk: number; def: number; drain: number; poss: number }> = {
  retranca: { atk: 0.72, def: 1.28, drain: 0.85, poss: 0.78 },
  equilibrio: { atk: 1.0, def: 1.0, drain: 1.0, poss: 1.0 },
  ofensivo: { atk: 1.3, def: 0.75, drain: 1.15, poss: 1.18 },
  "contra-ataque": { atk: 0.95, def: 1.15, drain: 0.95, poss: 0.82 },
  "pressao-alta": { atk: 1.2, def: 0.9, drain: 1.35, poss: 1.25 },
};

export interface SectorStrength {
  attack: number;
  midfield: number;
  defense: number;
  keeper: number;
}

function avg(nums: number[]) {
  if (nums.length === 0) return 45;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function condition(p: Player) {
  return (p.stamina / 100) * (1 - p.wear / 250);
}

// ---------------- RNG determinístico (desvio aleatório controlado) ----------------

export function hashSeed(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: sequência reprodutível a partir de um estado numérico. */
function nextRandom(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) >>> 0;
  let x = t;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  const value = ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  return [value, t];
}

class Rng {
  constructor(private state: number) {}
  next() {
    const [value, state] = nextRandom(this.state);
    this.state = state;
    return value;
  }
  /** Desvio aleatório controlado em torno de 1 (ex: spread 0.18 => 0.82..1.18). */
  jitter(spread: number) {
    return 1 + (this.next() * 2 - 1) * spread;
  }
  pick<T>(arr: readonly T[]) {
    return arr[Math.floor(this.next() * arr.length)]!;
  }
  get seed() {
    return this.state;
  }
}

// ---------------- Setores ----------------

function starters(squad: Player[]) {
  return [...squad].sort((a, b) => b.overall * condition(b) - a.overall * condition(a));
}

export function lineup(squad: Player[]) {
  const s = starters(squad);
  const of = (pos: Player["position"], n: number) => s.filter((p) => p.position === pos).slice(0, n);
  const keeper = of("GOL", 1);
  const defenders = [...of("ZAG", 3), ...of("LAT", 2)];
  const midfielders = of("MEI", 4);
  const attackers = of("ATA", 2);
  return { keeper, defenders, midfielders, attackers };
}

export function sectorStrength(squad: Player[]): SectorStrength {
  const { keeper, defenders, midfielders, attackers } = lineup(squad);
  return {
    keeper: avg(keeper.map((p) => p.attributes.defending * condition(p))),
    defense: avg(
      defenders.map((p) => (p.attributes.defending * 0.7 + p.attributes.physical * 0.3) * condition(p)),
    ),
    midfield: avg(
      midfielders.map((p) => (p.attributes.passing * 0.6 + p.attributes.physical * 0.4) * condition(p)),
    ),
    attack: avg(
      attackers.map((p) => (p.attributes.finishing * 0.6 + p.attributes.pace * 0.4) * condition(p)),
    ),
  };
}

function tacticalEdge(mine: Tactic, theirs: Tactic) {
  let edge = 1;
  if (COUNTER[mine.posture].includes(theirs.posture)) edge += 0.18;
  if (COUNTER[theirs.posture].includes(mine.posture)) edge -= 0.15;
  edge += (mine.intensity - 5) * 0.012;
  return edge;
}

function chanceProbability(
  attacker: { sectors: SectorStrength; tactic: Tactic },
  defender: { sectors: SectorStrength; tactic: Tactic },
  possession: number,
) {
  const w = POSTURE_WEIGHTS[attacker.tactic.posture];
  const dw = POSTURE_WEIGHTS[defender.tactic.posture];
  const off = (attacker.sectors.attack * 0.55 + attacker.sectors.midfield * 0.45) * w.atk;
  const den = (defender.sectors.defense * 0.7 + defender.sectors.midfield * 0.3) * dw.def;
  const ratio = off / (off + den);
  const edge = tacticalEdge(attacker.tactic, defender.tactic);
  // contra-ataque converte pouca posse em chance mais limpa
  const possFactor =
    attacker.tactic.posture === "contra-ataque" ? 0.7 + (1 - possession / 100) * 0.6 : 0.6 + (possession / 100) * 0.8;
  return Math.max(0.01, Math.min(0.42, ratio * 0.30 * edge * possFactor));
}

// ---------------- Duelos individuais ----------------

function weighted<T>(rng: Rng, pool: T[], weight: (item: T) => number): T {
  const weights = pool.map((p) => Math.max(0.01, weight(p)));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng.next() * total;
  for (let i = 0; i < pool.length; i += 1) {
    r -= weights[i]!;
    if (r <= 0) return pool[i]!;
  }
  return pool[pool.length - 1]!;
}

export interface DuelResult {
  finisher: Player;
  defender: Player | null;
  keeper: Player | null;
  beatDefender: boolean;
  goal: boolean;
  saved: boolean;
}

/** Resolve Atacante vs Zagueiro e, se passar, Finalizador vs Goleiro. */
function resolveDuels(rng: Rng, attackSquad: Player[], defenceSquad: Player[], tactic: Tactic): DuelResult {
  const atk = lineup(attackSquad);
  const def = lineup(defenceSquad);
  const finishers = [...atk.attackers, ...atk.midfielders];
  const finisher = weighted(rng, finishers.length ? finishers : attackSquad, (p) =>
    (p.position === "ATA" ? 3 : 1) * p.overall * condition(p),
  );
  const defenderPool = def.defenders.length ? def.defenders : defenceSquad;
  const defender = defenderPool.length ? weighted(rng, defenderPool, (p) => p.attributes.defending) : null;
  const keeper = def.keeper[0] ?? null;

  // Duelo 1: drible/velocidade vs marcação
  const atkPower =
    (finisher.attributes.pace * 0.5 + finisher.attributes.finishing * 0.3 + finisher.attributes.physical * 0.2) *
    condition(finisher) *
    POSTURE_WEIGHTS[tactic.posture].atk *
    rng.jitter(0.22);
  const defPower = defender
    ? (defender.attributes.defending * 0.7 + defender.attributes.physical * 0.3) * condition(defender) * rng.jitter(0.22)
    : 30;
  const beatDefender = atkPower / (atkPower + defPower) > rng.next() * 0.9 + 0.05;

  if (!beatDefender) {
    return { finisher, defender, keeper, beatDefender: false, goal: false, saved: false };
  }

  // Duelo 2: finalização vs goleiro
  const shot = finisher.attributes.finishing * condition(finisher) * rng.jitter(0.25);
  const save = (keeper ? keeper.attributes.defending * condition(keeper) : 35) * 2.5 * rng.jitter(0.2);
  const goalChance = Math.max(0.05, Math.min(0.55, shot / (shot + save)));
  const goal = rng.next() < goalChance;
  return { finisher, defender, keeper, beatDefender: true, goal, saved: !goal && rng.next() < 0.6 };
}

// ---------------- Estado ao vivo ----------------

export interface LiveSide {
  club: Club;
  squad: Player[]; // cópias com stamina viva durante a partida
}

export interface LiveMatchState extends MatchState {
  seed: number;
  sides: { home: LiveSide; away: LiveSide };
}

export interface SideRuntime {
  club: Club;
  sectors: SectorStrength;
}

export function createMatch(home: Club, away: Club, seed?: string): LiveMatchState {
  return {
    minute: 0,
    home: { name: home.name, score: 0, shots: 0, possession: 50 },
    away: { name: away.name, score: 0, shots: 0, possession: 50 },
    events: [{ minute: 0, side: "neutral", type: "info", text: "Bola rolando no estádio." }],
    finished: false,
    seed: hashSeed(seed ?? `${home.id}-${away.id}-${Date.now()}`),
    sides: {
      home: { club: home, squad: home.squad.map((p) => ({ ...p })) },
      away: { club: away, squad: away.squad.map((p) => ({ ...p })) },
    },
  };
}

const CHANCE_TEXT = [
  "chuta colocado no canto direito",
  "arrisca de fora da área",
  "invade a área pela ponta e bate cruzado",
  "toca de calcanhar e finaliza",
  "aparece livre no segundo pau e cabeceia",
  "cobra falta com veneno",
];

/** Drena stamina por minuto conforme postura e intensidade (pesa no 2º tempo). */
function drainStamina(squad: Player[], tactic: Tactic, minute: number): Player[] {
  const base = POSTURE_WEIGHTS[tactic.posture].drain * (0.9 + tactic.intensity / 20) * 0.32;
  const fatigue = minute > 45 ? 1.25 : 1;
  return squad.map((p) => {
    const resistance = 0.7 + (p.attributes.physical / 100) * 0.6;
    return {
      ...p,
      stamina: Math.max(15, p.stamina - (base * fatigue) / resistance),
    };
  });
}

/**
 * ETAPA 2 — avança 1 minuto da partida.
 * Posse por meio-campo + postura, chances ponderadas por atributos vs defesa,
 * duelos individuais com RNG controlado, stamina viva e log textual.
 */
export function simulateMinute(
  matchState: LiveMatchState,
  tacticsP1: Tactic,
  tacticsP2: Tactic,
): LiveMatchState {
  if (matchState.finished) return matchState;

  const minute = matchState.minute + 1;
  const rng = new Rng(matchState.seed + minute * 7919);
  const events: MatchEvent[] = [];

  // stamina do minuto antes de medir força
  const homeSquad = drainStamina(matchState.sides.home.squad, tacticsP1, minute);
  const awaySquad = drainStamina(matchState.sides.away.squad, tacticsP2, minute);

  const homeSectors = sectorStrength(homeSquad);
  const awaySectors = sectorStrength(awaySquad);

  // ---- posse de bola: meio-campo x postura ----
  const hMid = homeSectors.midfield * POSTURE_WEIGHTS[tacticsP1.posture].poss;
  const aMid = awaySectors.midfield * POSTURE_WEIGHTS[tacticsP2.posture].poss;
  const homePossession = Math.round(Math.max(25, Math.min(75, (hMid / (hMid + aMid)) * 100 * rng.jitter(0.05))));

  const next: LiveMatchState = {
    ...matchState,
    minute,
    home: { ...matchState.home, possession: homePossession },
    away: { ...matchState.away, possession: 100 - homePossession },
    sides: {
      home: { ...matchState.sides.home, squad: homeSquad },
      away: { ...matchState.sides.away, squad: awaySquad },
    },
  };

  const sides = [
    {
      key: "home" as const,
      tactic: tacticsP1,
      oppTactic: tacticsP2,
      sectors: homeSectors,
      oppSectors: awaySectors,
      squad: homeSquad,
      oppSquad: awaySquad,
      name: matchState.sides.home.club.name,
      possession: homePossession,
      homeBoost: 1.06,
    },
    {
      key: "away" as const,
      tactic: tacticsP2,
      oppTactic: tacticsP1,
      sectors: awaySectors,
      oppSectors: homeSectors,
      squad: awaySquad,
      oppSquad: homeSquad,
      name: matchState.sides.away.club.name,
      possession: 100 - homePossession,
      homeBoost: 1,
    },
  ];

  for (const s of sides) {
    const p = chanceProbability(
      { sectors: s.sectors, tactic: s.tactic },
      { sectors: s.oppSectors, tactic: s.oppTactic },
      s.possession,
    );
    if (rng.next() >= p * s.homeBoost) continue;

    const duel = resolveDuels(rng, s.squad, s.oppSquad, s.tactic);
    const move = rng.pick(CHANCE_TEXT);

    if (!duel.beatDefender) {
      events.push({
        minute,
        side: s.key,
        type: "falta",
        text: `Minuto ${minute}: ${duel.finisher.name} tenta avançar, mas ${duel.defender?.name ?? "a defesa"} chega firme e corta o ataque.`,
      });
      continue;
    }

    next[s.key].shots += 1;

    if (duel.goal) {
      next[s.key].score += 1;
      events.push({
        minute,
        side: s.key,
        type: "gol",
        text: `Minuto ${minute}: ${duel.finisher.name} ${move}... GOL do ${s.name}!`,
      });
    } else if (duel.saved) {
      events.push({
        minute,
        side: s.key,
        type: "defesa",
        text: `Minuto ${minute}: ${duel.finisher.name} ${move}, mas ${duel.keeper?.name ?? "o goleiro"} faz grande defesa!`,
      });
    } else {
      events.push({
        minute,
        side: s.key,
        type: "chance",
        text: `Minuto ${minute}: ${duel.finisher.name} ${move} e a bola passa perto do gol.`,
      });
    }
  }

  if (minute === 45) events.push({ minute, side: "neutral", type: "info", text: "Fim do primeiro tempo." });
  if (minute >= 90) {
    events.push({ minute, side: "neutral", type: "info", text: "Fim de jogo!" });
    next.finished = true;
  }

  next.events = [...matchState.events, ...events];
  return next;
}

/** Compatibilidade: usa as táticas atuais dos clubes em jogo. */
export function tickMinute(
  state: LiveMatchState,
  home: SideRuntime,
  away: SideRuntime,
): LiveMatchState {
  return simulateMinute(state, home.club.tactic, away.club.tactic);
}

/** Desgaste pós-partida: reduz stamina e aumenta wear conforme intensidade. */
export function applyMatchWear(club: Club): Club {
  const drain = POSTURE_WEIGHTS[club.tactic.posture].drain * (club.tactic.intensity / 6);
  return {
    ...club,
    squad: club.squad.map((p) => ({
      ...p,
      stamina: Math.max(20, Math.round(p.stamina - 18 * drain)),
      wear: Math.min(100, Math.round(p.wear + 3 * drain)),
    })),
  };
}

export { POSTURE_WEIGHTS, COUNTER };
