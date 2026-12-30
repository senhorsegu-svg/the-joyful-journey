/** Confronto de estilos, adversário e leitura do auxiliar técnico. */
import { getFormation } from "./formations";
import type { MatchPosture, MatchSim, MatchTeam } from "./matchEngine";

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
  if (frontStamina(sim.home) < 65)
    tips.push("Seu meio e ataque estão cansados: faça substituições.");
  return tips;
}
