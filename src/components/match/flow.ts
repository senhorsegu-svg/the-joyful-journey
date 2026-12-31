/**
 * Posse contínua: a bola sempre tem dono e só viaja em passes, conduções e chutes.
 * É apenas a encenação. Quem decide lances e placar continua sendo o motor.
 */
import type { MatchSim, MatchTeam } from "@/utils/matchEngine";

export type Side = "home" | "away";
type Outcome = "gol" | "defesa" | "desarme" | "fora";

export interface FlowDot {
  id: string;
  side: Side;
  group: "GK" | "DEF" | "MID" | "ATK";
  x: number;
  y: number;
}

interface Attack {
  eventId: string;
  side: Side;
  outcome: Outcome;
  chain: string[];
  next: number;
  wing: number | undefined;
  defenderId?: string | undefined;
}

interface Flight {
  n: number;
  t: number;
  dur: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  to: string;
  from: string;
  shot: boolean;
  lift: number;
}

export interface FlowState {
  x: number;
  y: number;
  owner: string;
  flight: Flight | null;
  attack: Attack | null;
  wait: number;
  restart: Side | null;
  passes: number;
  held: Record<Side, number>;
}

export const newFlow = (): FlowState => ({
  x: 0.5,
  y: 0.5,
  owner: "",
  flight: null,
  attack: null,
  wait: 0.6,
  restart: null,
  passes: 0,
  held: { home: 1, away: 1 },
});

/** Ritmo de cada postura: quanto segura a bola, quanto busca a frente e quanto pressiona. */
const STYLE = {
  retranca: { hold: 0.85, forward: 0.5, reach: 0.3, press: 0 },
  equilibrada: { hold: 0.8, forward: 0.9, reach: 0.22, press: 0.04 },
  ofensiva: { hold: 0.55, forward: 1.5, reach: 0.26, press: 0.09 },
  "contra-ataque": { hold: 0.35, forward: 2.4, reach: 0.45, press: 0.02 },
} as const;

const key = (d: FlowDot) => `${d.side}:${d.id}`;
const other = (s: Side): Side => (s === "home" ? "away" : "home");
const dirOf = (s: Side) => (s === "home" ? 1 : -1);
const atX = (s: Side, a: number) => (s === "home" ? a : 1 - a);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

function nearest(dots: FlowDot[], side: Side, x: number, y: number) {
  return dots
    .filter((d) => d.side === side && d.group !== "GK")
    .sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0];
}

/** Escolhe o companheiro conforme postura e largura do time. */
function choosePass(dots: FlowDot[], owner: FlowDot, team: MatchTeam) {
  const style = STYLE[team.posture];
  const width = team.instructions?.general.width ?? "normal";
  const options = dots.filter((d) => d.side === owner.side && d !== owner && d.group !== "GK");
  const weights = options.map((d) => {
    const reach = Math.exp(-dist(d.x, d.y, owner.x, owner.y) / style.reach);
    const ahead = Math.exp(dirOf(owner.side) * (d.x - owner.x) * style.forward * 4);
    const flank = Math.abs(d.y - 0.5);
    const wide = width === "largo" ? 0.4 + flank * 4 : width === "estreito" ? 1.2 - flank * 2 : 1;
    return reach * ahead * Math.max(0.1, wide);
  });
  let roll = Math.random() * weights.reduce((n, w) => n + w, 0);
  return options[weights.findIndex((w) => (roll -= w) <= 0)] ?? options[0];
}

function kick(f: FlowState, from: FlowDot, to: FlowDot, tx: number, ty: number, shot = false) {
  const length = dist(f.x, f.y, tx, ty);
  f.flight = {
    n: ++f.passes,
    t: 0,
    dur: Math.max(0.25, length / (shot ? 0.8 : 0.45)),
    sx: f.x,
    sy: f.y,
    tx: clamp(tx, -0.01, 1.01),
    ty: clamp(ty, 0.04, 0.96),
    to: key(to),
    from: key(from),
    shot,
    // passe curto é rasteiro; só bola longa e chute sobem
    lift: shot ? 0.025 : length > 0.3 ? 0.035 : 0,
  };
  f.owner = "";
}

export function startAttack(f: FlowState, attack: Omit<Attack, "next">) {
  f.attack = { ...attack, next: 0 };
  f.restart = null;
  f.wait = Math.min(f.wait, 0.25);
}

export function advanceFlow(f: FlowState, dots: FlowDot[], sim: MatchSim, dt: number) {
  const byKey = (k: string) => dots.find((d) => key(d) === k);
  let resolved: { eventId: string; goalBy: Side | null } | null = null;
  const attack = f.attack;

  if (f.flight) {
    const flight = f.flight;
    flight.t = Math.min(1, flight.t + dt / flight.dur);
    // o passe acompanha quem vai receber
    const target = flight.shot ? undefined : byKey(flight.to);
    if (target) {
      const pull = Math.min(1, dt * 3 + flight.t ** 4);
      flight.tx += (target.x - flight.tx) * pull;
      flight.ty += (target.y - flight.ty) * pull;
    }
    const ease = flight.shot ? flight.t : 1 - (1 - flight.t) ** 1.6;
    f.x = flight.sx + (flight.tx - flight.sx) * ease;
    f.y = flight.sy + (flight.ty - flight.sy) * ease;
    if (flight.t >= 1) {
      f.flight = null;
      f.owner = flight.to;
      const style = STYLE[sim[byKey(f.owner)?.side ?? "home"].posture];
      f.wait = attack ? 0.3 : style.hold;
      if (flight.shot && attack) {
        resolved = {
          eventId: attack.eventId,
          goalBy: attack.outcome === "gol" ? attack.side : null,
        };
        if (attack.outcome === "gol") {
          f.restart = other(attack.side);
          f.owner = "";
          f.wait = 3;
        } else f.wait = 1.1;
        f.attack = null;
      }
    }
  } else if (f.restart) {
    f.wait -= dt;
    if (f.wait <= 0) {
      // bola volta rolando ao centro para a saída
      const starter = nearest(dots, f.restart, 0.5, 0.5);
      if (starter) kick(f, starter, starter, 0.5, 0.5);
      f.restart = null;
    }
  } else {
    let owner = byKey(f.owner);
    if (!owner) {
      owner = nearest(dots, "home", f.x, f.y);
      if (!owner) return { resolved, flight: null };
      f.owner = key(owner);
    }
    // no pé do dono, sem nunca ultrapassar a velocidade de um passe
    const gx = owner.x + dirOf(owner.side) * 0.012 - f.x;
    const gy = owner.y - f.y;
    const gap = Math.hypot(gx, gy);
    const step = gap ? Math.min(1, (dt * 0.45) / gap, dt * 12) : 0;
    f.x += gx * step;
    f.y += gy * step;
    f.held[owner.side] += dt;
    if (gap < 0.04) f.wait -= dt;
    if (f.wait <= 0) {
      if (attack) playAttack(f, dots, owner, attack, (r) => (resolved = r));
      else freePass(f, dots, owner, sim);
    }
  }
  return {
    resolved: resolved as { eventId: string; goalBy: Side | null } | null,
    flight: f.flight,
  };
}

/** Circulação normal: passes pela tática, com risco de interceptação pela pressão adversária. */
function freePass(f: FlowState, dots: FlowDot[], owner: FlowDot, sim: MatchSim) {
  const team = sim[owner.side];
  const mate = choosePass(dots, owner, team);
  if (!mate) return;
  const passing = team.starters.find((p) => p.id === owner.id)?.passing ?? 60;
  const share = f.held[owner.side] / (f.held.home + f.held.away);
  const tooMuch = share > sim.possession[owner.side] / 100 ? 0.14 : 0;
  const risk =
    0.04 +
    dist(owner.x, owner.y, mate.x, mate.y) * 0.2 +
    STYLE[sim[other(owner.side)].posture].press +
    tooMuch -
    (passing - 60) / 400;
  const thief =
    Math.random() < risk
      ? nearest(dots, other(owner.side), (owner.x + mate.x) / 2, (owner.y + mate.y) / 2)
      : undefined;
  if (thief) kick(f, owner, thief, thief.x, thief.y);
  else kick(f, owner, mate, mate.x + dirOf(owner.side) * 0.025, mate.y);
}

/** Lance do motor: recupera a bola, passa pelos jogadores escolhidos e define. */
function playAttack(
  f: FlowState,
  dots: FlowDot[],
  owner: FlowDot,
  attack: Attack,
  done: (r: { eventId: string; goalBy: Side | null }) => void,
) {
  const find = (id: string | undefined) => dots.find((d) => d.side === attack.side && d.id === id);
  const goal = atX(attack.side, 1);
  while (attack.next < attack.chain.length && !find(attack.chain[attack.next])) attack.next++;
  const id = attack.chain[attack.next];
  if (id !== undefined) {
    const receiver = find(id)!;
    const last = attack.next === attack.chain.length - 1;
    attack.next++;
    if (receiver === owner) {
      f.wait = 0.2;
      return;
    }
    const t = attack.chain.length > 1 ? (attack.next - 1) / (attack.chain.length - 1) : 1;
    const onWing = attack.wing !== undefined && attack.next === attack.chain.length - 1;
    // cada passe avança um pouco, sem teletransporte: parte de onde o jogador está
    const spot = atX(attack.side, last ? 0.85 : onWing ? 0.76 : 0.3 + 0.38 * t);
    kick(
      f,
      owner,
      receiver,
      (spot + receiver.x) / 2 + (last ? (spot - receiver.x) / 2 : 0),
      onWing ? attack.wing! : last ? clamp(receiver.y, 0.38, 0.62) : receiver.y,
    );
    return;
  }
  const rival = other(attack.side);
  if (attack.outcome === "desarme") {
    const marker =
      dots.find((d) => d.side === rival && d.id === attack.defenderId) ??
      nearest(dots, rival, f.x, f.y);
    if (marker) kick(f, owner, marker, marker.x, marker.y);
    f.attack = null;
    done({ eventId: attack.eventId, goalBy: null });
    return;
  }
  const keeper = dots.find((d) => d.side === rival && d.group === "GK") ?? owner;
  const y = 0.44 + Math.random() * 0.12;
  if (attack.outcome === "gol") kick(f, owner, keeper, atX(attack.side, 0.995), y, true);
  else if (attack.outcome === "defesa")
    kick(f, owner, keeper, goal - dirOf(attack.side) * 0.045, y, true);
  else kick(f, owner, keeper, atX(attack.side, 1.01), Math.random() < 0.5 ? 0.33 : 0.67, true);
}
