/** Categoria de base: pacotes, potencial, treino e preço de venda. */
import { generatePlayer, rollTier } from "./generator";
import type { Player } from "./types";

export const PACK_COST = 9000;
export const PACK_SIZE = 3;
export const TRAIN_COST = 1000;
export const TRAIN_SLOTS = 5;

/** Faixa exibida (min–max) e teto real, fixos para cada jogador. */
export function potentialOf(p: Player) {
  if (p.potential) return p.potential;
  let h = 0;
  for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  let [lo, hi] = p.age <= 21 ? [8, 22] : p.age <= 25 ? [3, 12] : p.age <= 28 ? [1, 5] : [0, 0];
  // quem já é muito bom tem menos espaço para crescer
  if (p.overall >= 75) [lo, hi] = [Math.ceil(lo / 3), Math.ceil(hi / 2)];
  const min = Math.min(99, p.overall + lo);
  const max = Math.min(99, p.overall + hi);
  return { min, max, real: min + (h % (max - min + 1)) };
}

export function potentialLabel(p: Player) {
  const { min, max } = potentialOf(p);
  return max <= p.overall ? "no auge" : `${min}–${max}`;
}

/** Venda cresce muito com a força; um pacote devolve, em média, bem menos do que custa. */
export function salePrice(p: Player) {
  return Math.max(200, Math.round(p.overall ** 6 / 3e8) * 10);
}

export function openYouthPack(): Player[] {
  return Array.from({ length: PACK_SIZE }, () => {
    const player = generatePlayer(undefined, rollTier());
    player.age = 16 + Math.floor(Math.random() * 6);
    player.potential = potentialOf(player);
    return player;
  });
}

/** Quem vai ao próximo treino: os jovens com mais espaço para evoluir. */
export function trainees(squad: Player[]) {
  return squad
    .filter((p) => p.age <= 25 && potentialOf(p).real > p.overall)
    .sort((a, b) => potentialOf(b).real - b.overall - (potentialOf(a).real - a.overall))
    .slice(0, TRAIN_SLOTS);
}

export function trainSquad(squad: Player[]) {
  const chosen = new Set(trainees(squad).map((p) => p.id));
  const report: string[] = [];
  const next = squad.map((p) => {
    if (!chosen.has(p.id)) return p;
    const potential = potentialOf(p);
    const wanted = p.age <= 21 ? 1 + Math.floor(Math.random() * 2) : 1;
    const gain = Math.min(wanted, potential.real - p.overall);
    const overall = p.overall + gain;
    const up = (n: number) => Math.min(99, n + gain);
    const a = p.attributes;
    report.push(`${p.name} ${p.overall} → ${overall}`);
    return {
      ...p,
      potential,
      overall,
      attributes: {
        pace: up(a.pace),
        finishing: up(a.finishing),
        passing: up(a.passing),
        defending: up(a.defending),
        physical: up(a.physical),
      },
      salary: Math.round(overall * overall * 0.12),
      value: Math.round(overall * overall * 3.5),
    };
  });
  return { squad: next, report };
}
