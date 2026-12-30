/** Confronto de estilos, adversário e leitura do auxiliar técnico. */
import { getFormation } from "./formations";
import type { MatchPlayer, MatchPosture, MatchSim, MatchTeam } from "./matchEngine";

const POSTURE_KEY = "fnft:club-posture:v1";
export const POSTURES: MatchPosture[] = ["retranca", "equilibrada", "ofensiva", "contra-ataque"];

export function loadPosture(): MatchPosture {
  try {
    const raw = window.localStorage.getItem(POSTURE_KEY) as MatchPosture | null;
    if (raw && POSTURES.includes(raw)) return raw;
  } catch {
    /* sem armazenamento */
  }
  return "equilibrada";
}

export function savePosture(posture: MatchPosture) {
  try {
    window.localStorage.setItem(POSTURE_KEY, posture);
  } catch {
    /* storage cheio */
  }
}

/** Energia média do meio e do ataque: é onde o cansaço tira chances. */
export function frontStamina(team: MatchTeam) {
  const front = team.starters.filter((p) => p.group === "MID" || p.group === "ATK");
  return front.reduce((n, p) => n + p.stamina, 0) / Math.max(1, front.length);
}

/** Quanto o plano de um time cria (ou perde) chances contra o plano do outro. */
export function matchupChance(atk: MatchTeam, def: MatchTeam) {
  const width = atk.instructions?.general.width ?? "normal";
  const forwards = getFormation(atk.formation).slots.filter((s) => s.group === "ATK").length;
  let mul = 1;
  if (def.posture === "retranca") {
    if (width === "largo") mul *= 1.35;
    if (width === "estreito") mul *= 0.7;
    if (atk.posture === "contra-ataque") mul *= 0.6;
    if (atk.posture === "ofensiva") mul *= 1.1;
    if (forwards >= 3) mul *= 1.15;
  } else if (def.posture === "ofensiva") {
    if (atk.posture === "contra-ataque") mul *= 1.5;
  } else if (def.posture === "contra-ataque") {
    if (atk.posture === "ofensiva") mul *= 0.8;
    if (atk.posture === "equilibrada") mul *= 1.2;
  }
  if (frontStamina(atk) < 60) mul *= 0.75;
  return mul;
}

/** O que qualquer treinador enxerga do banco: fatos, sem a solução. */
export function readMatch(sim: MatchSim) {
  const names = {
    retranca: "recuado, na retranca",
    equilibrada: "equilibrado",
    ofensiva: "avançado, atacando muito",
    "contra-ataque": "esperando para contra-atacar",
  };
  return [
    `Adversário ${names[sim.away.posture]} (${sim.away.formation ?? "4-4-2"}).`,
    `Finalizações ${sim.shots.home} x ${sim.shots.away}, posse ${sim.possession.home}%.`,
    `Energia do seu meio e ataque: ${Math.round(frontStamina(sim.home))}%.`,
  ];
}

/** Recomendação paga do auxiliar. */
export function advise(sim: MatchSim) {
  const tips: string[] = [];
  if (sim.away.posture === "retranca")
    tips.push(
      "Abra o campo (largura: largo), saia do contra-ataque e, se puder, use três atacantes.",
    );
  if (sim.away.posture === "ofensiva")
    tips.push("Mude para Contra-Ataque: há espaço nas costas deles.");
  if (sim.away.posture === "contra-ataque")
    tips.push("Jogue Equilibrada: atacar com todos só alimenta o contra-ataque deles.");
  if (sim.away.posture === "equilibrada")
    tips.push("Sem ponto fraco claro: vença o meio-campo ou ajuste a postura ao placar.");
  return tips;
}

/** Quanto o jogador rende na postura atual, já descontado o cansaço. */
export function tacticalScore(p: MatchPlayer, posture: MatchPosture) {
  const key =
    posture === "ofensiva" ? p.finishing : posture === "retranca" ? p.defending : p.passing;
  const skill = (p.overall ?? (p.finishing + p.passing + p.defending) / 3) * 0.7 + key * 0.3;
  return skill * (0.6 + (0.4 * p.stamina) / 100);
}

/** Melhor reserva da mesma posição para a tática atual. */
export function bestReplacement(team: MatchTeam, out: MatchPlayer, taken = new Set<string>()) {
  return team.bench
    .filter((b) => !taken.has(b.id) && (b.position ?? b.group) === (out.position ?? out.group))
    .sort((a, b) => tacticalScore(b, team.posture) - tacticalScore(a, team.posture))[0];
}

export interface SubTip {
  out: MatchPlayer;
  in: MatchPlayer;
  when: "agora" | "em breve";
}

/** Quem trocar e quando: o cansaço decide o momento; a posição e a tática decidem o substituto. */
export function subAdvice(team: MatchTeam, minute: number): SubTip[] {
  const taken = new Set<string>();
  const tips: SubTip[] = [];
  for (const out of [...team.starters].sort((a, b) => a.stamina - b.stamina)) {
    if (tips.length >= Math.min(3, 5 - team.subsUsed)) break;
    if (out.group === "GK" || out.stamina >= 65) continue;
    const sub = bestReplacement(team, out, taken);
    // só vale se quem entra render mais que o titular cansado
    if (!sub || tacticalScore(sub, team.posture) <= tacticalScore(out, team.posture)) continue;
    taken.add(sub.id);
    const now = out.stamina < 45 || (out.stamina < 55 && minute >= 55);
    tips.push({ out, in: sub, when: now ? "agora" : "em breve" });
  }
  return tips;
}
