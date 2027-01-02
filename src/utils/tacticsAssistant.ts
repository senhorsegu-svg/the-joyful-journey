/**
 * Assistente de Tática Automática.
 *
 * Analisa o elenco (posições, overall, fôlego, contrato e atributos derivados)
 * e devolve um plano completo: formação, 11 titulares, banco priorizado,
 * funções individuais e instruções da equipe — mais um relatório legível.
 */

import { rolesForPlayer } from "./playerRoles";
import { traitOf } from "./traits";
import { playerOverall } from "./clubTactics";
import { getFormation, tagPosition, positionFit, type FormationId } from "./formations";
import type { MatchPlayer, MatchPositionGroup } from "./matchEngine";
import { buildProfile, type ContractMap } from "./playerProfile";
import { DEFAULT_ROLE, type PlayerRoleId } from "./playerRoles";
import {
  applyStrategy,
  DEFAULT_INSTRUCTIONS,
  STRATEGIES,
  type StrategyId,
  type TeamInstructions,
} from "./teamInstructions";

export type AutoMode = "ideal" | "retranca" | "contra-ataque" | "ataque-total";

export interface AutoTacticsPlan {
  formation: FormationId;
  starters: string[];
  bench: string[];
  roles: Record<string, PlayerRoleId>;
  instructions: TeamInstructions;
  /** Linhas do "Relatório do Assistente". */
  report: string[];
  formationReason: string;
  strategyName: string;
  captainName: string;
}

interface Metrics {
  overall: number;
  pace: number;
  vision: number;
  heading: number;
  crossing: number;
  tackling: number;
  composure: number;
  leadership: number;
  staminaAttr: number;
  age: number;
}

function metricsOf(p: MatchPlayer): Metrics {
  const profile = buildProfile(p);
  const get = (key: string) => profile.flat.find((i) => i.key === key)?.value ?? 60;
  return {
    overall: profile.overall,
    pace: get("pace"),
    vision: get("vision"),
    heading: get("heading"),
    crossing: get("crossing"),
    tackling: get("tackling"),
    composure: get("composure"),
    leadership: get("leadership"),
    staminaAttr: get("staminaAttr"),
    age: profile.age,
  };
}

const avg = (list: number[]) => (list.length ? list.reduce((s, v) => s + v, 0) / list.length : 0);

/** Média dos N melhores overalls de um setor. */
function sectorAvg(players: MatchPlayer[], group: MatchPositionGroup, n: number) {
  return avg(
    players
      .filter((p) => p.group === group)
      .map(playerOverall)
      .sort((a, b) => b - a)
      .slice(0, n),
  );
}

// ---------------- funções individuais ----------------

function bestRole(p: MatchPlayer, m: Metrics, mode: AutoMode): PlayerRoleId {
  if (p.group === "GK") return m.vision >= 72 && mode !== "retranca" ? "gk-libero" : "gk-tradicional";

  if (p.group === "DEF") {
    if (mode === "retranca") return "def-destruidor";
    if (m.pace >= 76 && m.crossing >= 72) return "def-lateral-atacante";
    if (m.vision >= 74 && p.passing >= 74) return "def-criativo";
    if (m.tackling >= 80) return "def-destruidor";
    return m.pace >= 74 ? "def-lateral-defensivo" : "def-equilibrado";
  }

  if (p.group === "MID") {
    if (mode === "retranca") return m.tackling >= 74 ? "mid-combativo" : "mid-equilibrado";
    if (m.pace >= 78 && m.crossing >= 72) return "mid-extremo";
    if (p.passing >= 78 && m.vision >= 76) return mode === "ataque-total" ? "mid-organizador-avancado" : "mid-regista";
    if (m.tackling >= 74 && m.staminaAttr >= 76) return m.staminaAttr >= 82 ? "mid-box-to-box" : "mid-combativo";
    if (m.crossing >= 74) return "mid-avancado-lateral";
    return "mid-equilibrado";
  }

  if (p.finishing >= 80 && m.heading >= 74) return m.heading >= 80 ? "atk-pivo" : "atk-finalizador";
  if (p.passing >= 76 && m.vision >= 74) return "atk-general";
  if (m.pace >= 80) return "atk-segundo-avancado";
  return DEFAULT_ROLE[p.group];
}

// ---------------- pontuação por vaga ----------------

function slotScore(p: MatchPlayer, m: Metrics, slotGroup: MatchPositionGroup, mode: AutoMode, healthy: boolean) {
  const fit = positionFit(slotGroup, p.group);
  let score = m.overall * (fit === "ok" ? 1 : fit === "adaptado" ? 0.88 : 0.7);
  if (p.stamina < 70) score -= 12;
  if (!healthy) score -= 8;
  if (mode === "retranca") score += m.tackling * 0.18 + (slotGroup === "DEF" ? 4 : 0);
  if (mode === "contra-ataque") score += m.pace * 0.22;
  if (mode === "ataque-total") score += (p.finishing + m.crossing) * 0.11;
  return score;
}

function pickFormation(squad: MatchPlayer[], mode: AutoMode): { id: FormationId; reason: string } {
  if (mode === "retranca") return { id: "5-4-1", reason: "Preset defensivo: bloco de cinco defensores e quatro no meio." };
  if (mode === "contra-ataque")
    return { id: "4-3-3", reason: "Preset de transição: três homens de frente para explorar o contra-ataque." };
  if (mode === "ataque-total")
    return { id: "4-2-3-1", reason: "Preset ofensivo: três meias avançados alimentando o camisa 9." };

  const def = sectorAvg(squad, "DEF", 4);
  const mid = sectorAvg(squad, "MID", 4);
  const atk = sectorAvg(squad, "ATK", 3);
  const wingers = squad.filter((p) => {
    const m = metricsOf(p);
    return (p.group === "ATK" || p.group === "MID") && m.pace >= 76 && m.crossing >= 70;
  }).length;
  const strikers = squad.filter((p) => p.group === "ATK" && playerOverall(p) >= 72).length;

  if (atk >= mid && atk >= def) {
    return wingers >= 3
      ? { id: "4-3-3", reason: `Seu ataque possui média ${Math.round(atk)} OVR com ${wingers} jogadores de velocidade pelos flancos.` }
      : { id: "4-2-3-1", reason: `Seu ataque possui média ${Math.round(atk)} OVR, melhor aproveitado com três meias avançados.` };
  }
  if (mid >= def) {
    return strikers >= 2
      ? { id: "4-4-2", reason: `Meio-campo média ${Math.round(mid)} OVR e ${strikers} atacantes de nível para a dupla de frente.` }
      : { id: "3-5-2", reason: `Meio-campo média ${Math.round(mid)} OVR é seu setor mais forte — cinco no meio dominam a posse.` };
  }
  return def - mid >= 6
    ? { id: "5-4-1", reason: `Defesa média ${Math.round(def)} OVR é seu departamento mais forte — linha de cinco.` }
    : { id: "5-3-2", reason: `Defesa média ${Math.round(def)} OVR sustenta um bloco de cinco com dupla de ataque.` };
}

function pickStrategy(squad: MatchPlayer[], mode: AutoMode): { id: StrategyId; reason: string } {
  if (mode === "retranca") return { id: "retranca", reason: "Preset manual: retranca com linha defensiva baixa." };
  if (mode === "contra-ataque") return { id: "contra-ataque", reason: "Preset manual: transições rápidas em velocidade." };
  if (mode === "ataque-total") return { id: "ataque-total", reason: "Preset manual: pressão máxima e volume de finalizações." };

  const ms = squad.map(metricsOf);
  const pace = avg(ms.map((m) => m.pace));
  const finishing = avg(squad.map((p) => p.finishing));
  const passing = avg(squad.map((p) => p.passing));
  const vision = avg(ms.map((m) => m.vision));
  const overall = avg(ms.map((m) => m.overall));
  const crossing = avg(ms.map((m) => m.crossing));

  if (overall < 68)
    return { id: "retranca", reason: `Média do elenco (${Math.round(overall)} OVR) é inferior à divisão: bloco baixo e contenção.` };
  if ((pace + finishing) / 2 >= (passing + vision) / 2 + 3)
    return {
      id: crossing >= 76 ? "canais" : "contra-ataque",
      reason: `Velocidade média ${Math.round(pace)} e finalização ${Math.round(finishing)}: jogo direto em transição.`,
    };
  if ((passing + vision) / 2 >= 74)
    return { id: "de-tras", reason: `Passe médio ${Math.round(passing)} e visão ${Math.round(vision)}: construção curta a partir de trás.` };
  return { id: "alta-pressao", reason: `Elenco equilibrado (${Math.round(overall)} OVR): pressão alta para recuperar a bola cedo.` };
}

/** Núcleo do assistente: monta o plano tático completo. */
export function generateBestTactics(
  squad: MatchPlayer[],
  options: { mode?: AutoMode; contracts?: ContractMap; base?: TeamInstructions } = {},
): AutoTacticsPlan | null {
  if (squad.length < 11) return null;
  const mode = options.mode ?? "ideal";
  const contracts = options.contracts ?? {};
  const metrics = new Map(squad.map((p) => [p.id, metricsOf(p)] as const));
  const M = (p: MatchPlayer) => metrics.get(p.id)!;
  const healthy = (p: MatchPlayer) => (contracts[p.id]?.gamesLeft ?? 99) > 0;

  const { id: formationId, reason: formationReason } = pickFormation(squad, mode);
  const formation = getFormation(formationId);

  // --- 11 titulares por vaga
  const pool = [...squad];
  const starters: string[] = [];
  for (const slot of formation.slots) {
    let bestIdx = -1;
    let best = -Infinity;
    // gol é só de goleiro, e goleiro não joga na linha (salvo se não houver outra opção)
    const wantsKeeper = slot.group === "GK";
    const hasRightKind = pool.some((p) => (p.group === "GK") === wantsKeeper);
    pool.forEach((p, i) => {
      if (hasRightKind && (p.group === "GK") !== wantsKeeper) return;
      // primeiro quem é da posição; só improvisa se não sobrar ninguém
      const natural = tagPosition(slot.tag);
      if (pool.some((q) => q.position === natural) && p.position !== natural) return;
      const score = slotScore(p, M(p), slot.group, mode, healthy(p));
      if (score > best) {
        best = score;
        bestIdx = i;
      }
    });
    const pick = bestIdx >= 0 ? pool.splice(bestIdx, 1)[0] : undefined;
    starters.push(pick ? pick.id : "");
  }

  // --- banco: 1 GK, 2 DEF, 2 MID, 2 ATK e o resto por overall
  const quota: [MatchPositionGroup, number][] = [
    ["GK", 1],
    ["DEF", 2],
    ["MID", 2],
    ["ATK", 2],
  ];
  const rest = [...pool].sort((a, b) => M(b).overall - M(a).overall);
  const bench: string[] = [];
  for (const [group, count] of quota) {
    for (let i = 0; i < count; i += 1) {
      const idx = rest.findIndex((p) => p.group === group);
      if (idx >= 0) bench.push(rest.splice(idx, 1)[0]!.id);
    }
  }
  bench.push(...rest.map((p) => p.id));

  // --- funções individuais
  const roles: Record<string, PlayerRoleId> = {};
  for (const p of squad) roles[p.id] = bestRole(p, M(p), mode);
  // o titular usa a própria característica sempre que a vaga permite
  starters.forEach((id, i) => {
    const p = squad.find((q) => q.id === id);
    if (!p?.position) return;
    const trait = traitOf(p.position, p.id).id;
    if (rolesForPlayer(p.group, formation.slots[i]?.tag).some((r) => r.id === trait))
      roles[id] = trait;
  });

  // --- instruções + bolas paradas
  const { id: strategyId, reason: strategyReason } = pickStrategy(squad, mode);
  const startersPlayers = starters.map((id) => squad.find((p) => p.id === id)).filter((p): p is MatchPlayer => !!p);
  const byBest = (fn: (p: MatchPlayer) => number) =>
    [...startersPlayers].sort((x, y) => fn(y) - fn(x))[0] ?? startersPlayers[0]!;

  const captain = byBest((p) => M(p).leadership * 2 + M(p).age + M(p).overall);
  const penalty = byBest((p) => p.finishing + M(p).composure);
  const freeKick = byBest((p) => M(p).composure + M(p).crossing * 0.5);
  const corner = byBest((p) => M(p).crossing);

  const base = options.base ?? DEFAULT_INSTRUCTIONS;
  const instructions: TeamInstructions = {
    ...applyStrategy(base, strategyId),
    roles: {
      captain: captain.id,
      penalty: penalty.id,
      freeKickLeft: freeKick.id,
      freeKickRight: penalty.id,
      cornerLeft: corner.id,
      cornerRight: freeKick.id,
    },
  };

  const strategyName = STRATEGIES.find((s) => s.id === strategyId)?.name ?? "Equilibrado";
  const outOfPosition = startersPlayers.filter(
    (p, i) => formation.slots[i] && positionFit(formation.slots[i]!.group, p.group) !== "ok",
  ).length;
  const tired = startersPlayers.filter((p) => p.stamina < 70).length;

  const report = [
    `Formação sugerida: ${formation.label} — ${formationReason}`,
    `Estratégia aplicada: ${strategyName} — ${strategyReason}`,
    `Capitão definido: ${captain.name} (Liderança ${M(captain).leadership})`,
    `Pênaltis e faltas: ${penalty.name} (Finalização ${penalty.finishing}) · Escanteios: ${corner.name} (Cruzamento ${M(corner).crossing})`,
    `Banco montado com ${bench.length} reservas priorizando cobertura direta por setor.`,
    outOfPosition > 0
      ? `Atenção: ${outOfPosition} titular(es) atuando adaptado — elenco sem opção nativa para a vaga.`
      : "Todos os 11 titulares estão em posição natural.",
    tired > 0
      ? `${tired} titular(es) abaixo de 70% de fôlego foram penalizados na escolha.`
      : "Todos os titulares acima de 70% de fôlego.",
  ];

  return {
    formation: formationId,
    starters,
    bench,
    roles,
    instructions,
    report,
    formationReason,
    strategyName,
    captainName: captain.name,
  };
}
