import type { Club, MatchEvent, MatchState, Player, Posture, Tactic } from "./types";

/** Vantagem tática: chave vence a coluna (pedra-papel-tesoura ampliado). */
const COUNTER: Record<Posture, Posture[]> = {
  retranca: ["pressao-alta", "ofensivo"],
  "contra-ataque": ["pressao-alta", "ofensivo"],
  "pressao-alta": ["equilibrio", "retranca"],
  ofensivo: ["retranca", "equilibrio"],
  equilibrio: ["contra-ataque"],
};

const POSTURE_WEIGHTS: Record<Posture, { atk: number; def: number; drain: number }> = {
  retranca: { atk: 0.72, def: 1.28, drain: 0.85 },
  equilibrio: { atk: 1.0, def: 1.0, drain: 1.0 },
  ofensivo: { atk: 1.3, def: 0.75, drain: 1.15 },
  "contra-ataque": { atk: 0.95, def: 1.15, drain: 0.95 },
  "pressao-alta": { atk: 1.2, def: 0.9, drain: 1.35 },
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

export function sectorStrength(squad: Player[]): SectorStrength {
  const starters = [...squad].sort((a, b) => b.overall * condition(b) - a.overall * condition(a));
  const of = (pos: Player["position"], n: number) =>
    starters.filter((p) => p.position === pos).slice(0, n);

  const gk = of("GOL", 1);
  const def = [...of("ZAG", 3), ...of("LAT", 2)];
  const mid = of("MEI", 4);
  const att = of("ATA", 2);

  return {
    keeper: avg(gk.map((p) => p.attributes.defending * condition(p))),
    defense: avg(def.map((p) => (p.attributes.defending * 0.7 + p.attributes.physical * 0.3) * condition(p))),
    midfield: avg(mid.map((p) => (p.attributes.passing * 0.6 + p.attributes.physical * 0.4) * condition(p))),
    attack: avg(att.map((p) => (p.attributes.finishing * 0.6 + p.attributes.pace * 0.4) * condition(p))),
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
) {
  const w = POSTURE_WEIGHTS[attacker.tactic.posture];
  const dw = POSTURE_WEIGHTS[defender.tactic.posture];
  const off = (attacker.sectors.attack * 0.55 + attacker.sectors.midfield * 0.45) * w.atk;
  const den = (defender.sectors.defense * 0.7 + defender.sectors.midfield * 0.3) * dw.def;
  const ratio = off / (off + den);
  const edge = tacticalEdge(attacker.tactic, defender.tactic);
  // ~0.11 base por minuto -> jogos com 4-12 chances por lado
  return Math.max(0.015, Math.min(0.2, ratio * 0.14 * edge));
}

function conversion(attacker: SectorStrength, defender: SectorStrength) {
  const p = attacker.attack / (attacker.attack + defender.keeper * 2.6);
  return Math.max(0.05, Math.min(0.32, p));
}

export interface SideRuntime {
  club: Club;
  sectors: SectorStrength;
}

export function createMatch(home: Club, away: Club): MatchState {
  return {
    minute: 0,
    home: { name: home.name, score: 0, shots: 0, possession: 50 },
    away: { name: away.name, score: 0, shots: 0, possession: 50 },
    events: [{ minute: 0, side: "neutral", type: "info", text: "Bola rolando no estádio." }],
    finished: false,
  };
}

const CHANCE_TEXT = [
  "arrisca de fora da área",
  "invade a área pela ponta",
  "toca de calcanhar e finaliza",
  "aparece livre no segundo pau",
  "cobra falta com veneno",
];

/** Avança um minuto da partida. Retorna novo estado (imutável). */
export function tickMinute(
  state: MatchState,
  home: SideRuntime,
  away: SideRuntime,
): MatchState {
  if (state.finished) return state;
  const minute = state.minute + 1;
  const events: MatchEvent[] = [];

  const sides: Array<["home" | "away", SideRuntime, SideRuntime]> = [
    ["home", home, away],
    ["away", away, home],
  ];

  const next = {
    ...state,
    minute,
    home: { ...state.home },
    away: { ...state.away },
  };

  for (const [key, atk, def] of sides) {
    const pAtk = { sectors: atk.sectors, tactic: atk.club.tactic };
    const pDef = { sectors: def.sectors, tactic: def.club.tactic };
    const homeBoost = key === "home" ? 1.06 : 1;
    if (Math.random() < chanceProbability(pAtk, pDef) * homeBoost) {
      next[key].shots += 1;
      const scorer = pickScorer(atk.club);
      if (Math.random() < conversion(atk.sectors, def.sectors)) {
        next[key].score += 1;
        events.push({
          minute,
          side: key,
          type: "gol",
          text: `GOL! ${scorer} marca para o ${atk.club.name}!`,
        });
      } else {
        const saved = Math.random() < 0.55;
        events.push({
          minute,
          side: key,
          type: saved ? "defesa" : "chance",
          text: saved
            ? `${scorer} ${CHANCE_TEXT[Math.floor(Math.random() * CHANCE_TEXT.length)]}, mas o goleiro salva.`
            : `${scorer} ${CHANCE_TEXT[Math.floor(Math.random() * CHANCE_TEXT.length)]} e leva perigo.`,
        });
      }
    }
  }

  // posse baseada no meio-campo e postura
  const hMid = home.sectors.midfield * POSTURE_WEIGHTS[home.club.tactic.posture].atk;
  const aMid = away.sectors.midfield * POSTURE_WEIGHTS[away.club.tactic.posture].atk;
  const hPos = Math.round((hMid / (hMid + aMid)) * 100);
  next.home.possession = hPos;
  next.away.possession = 100 - hPos;

  if (minute === 45) events.push({ minute, side: "neutral", type: "info", text: "Fim do primeiro tempo." });
  if (minute >= 90) {
    events.push({ minute, side: "neutral", type: "info", text: "Fim de jogo!" });
    next.finished = true;
  }

  next.events = [...state.events, ...events];
  return next;
}

function pickScorer(club: Club) {
  const candidates = club.squad.filter((p) => p.position === "ATA" || p.position === "MEI");
  const pool = candidates.length > 0 ? candidates : club.squad;
  const weights = pool.map((p) => (p.position === "ATA" ? 3 : 1) * p.overall);
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i += 1) {
    r -= weights[i]!;
    if (r <= 0) return pool[i]!.name;
  }
  return pool[0]!.name;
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
