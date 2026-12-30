/**
 * Presets de formação para o campo tático interativo.
 * Coordenadas em % do campo: y=92 é a própria baliza, y=10 é o ataque.
 */

import type { MatchPositionGroup } from "./matchEngine";

export type FormationId = "4-4-2" | "4-3-3" | "4-2-3-1" | "3-5-2" | "5-3-2" | "5-4-1" | "4-1-4-1";

export interface FormationSlot {
  key: string;
  group: MatchPositionGroup;
  /** Sigla exibida no token (ZAG, VOL, ATA...). */
  tag: string;
  x: number;
  y: number;
}

export interface Formation {
  id: FormationId;
  label: string;
  desc: string;
  slots: FormationSlot[];
}

const s = (key: string, group: MatchPositionGroup, tag: string, x: number, y: number): FormationSlot => ({
  key,
  group,
  tag,
  x,
  y,
});

export const FORMATIONS: Formation[] = [
  {
    id: "4-4-2",
    label: "4-4-2",
    desc: "Duas linhas de quatro compactas e dupla de ataque.",
    slots: [
      s("gk", "GK", "GOL", 50, 92),
      s("d1", "DEF", "LD", 14, 72),
      s("d2", "DEF", "ZAG", 36, 77),
      s("d3", "DEF", "ZAG", 64, 77),
      s("d4", "DEF", "LE", 86, 72),
      s("m1", "MID", "MD", 14, 48),
      s("m2", "MID", "VOL", 37, 53),
      s("m3", "MID", "MC", 63, 53),
      s("m4", "MID", "ME", 86, 48),
      s("a1", "ATK", "ATA", 38, 20),
      s("a2", "ATK", "ATA", 62, 20),
    ],
  },
  {
    id: "4-3-3",
    label: "4-3-3",
    desc: "Trio de meio com volante fixo e três homens de frente.",
    slots: [
      s("gk", "GK", "GOL", 50, 92),
      s("d1", "DEF", "LD", 14, 72),
      s("d2", "DEF", "ZAG", 36, 77),
      s("d3", "DEF", "ZAG", 64, 77),
      s("d4", "DEF", "LE", 86, 72),
      s("m1", "MID", "VOL", 50, 58),
      s("m2", "MID", "MC", 30, 46),
      s("m3", "MID", "MC", 70, 46),
      s("a1", "ATK", "PD", 16, 22),
      s("a2", "ATK", "ATA", 50, 14),
      s("a3", "ATK", "PE", 84, 22),
    ],
  },
  {
    id: "4-2-3-1",
    label: "4-2-3-1",
    desc: "Duplo pivô com meia-armador e trio ofensivo apoiando o 9.",
    slots: [
      s("gk", "GK", "GOL", 50, 92),
      s("d1", "DEF", "LD", 14, 72),
      s("d2", "DEF", "ZAG", 36, 77),
      s("d3", "DEF", "ZAG", 64, 77),
      s("d4", "DEF", "LE", 86, 72),
      s("m1", "MID", "VOL", 37, 60),
      s("m2", "MID", "VOL", 63, 60),
      s("m3", "MID", "ME", 16, 38),
      s("m4", "MID", "MEI", 50, 36),
      s("m5", "MID", "MD", 84, 38),
      s("a1", "ATK", "ATA", 50, 14),
    ],
  },
  {
    id: "3-5-2",
    label: "3-5-2",
    desc: "Três zagueiros, alas largos e superioridade no meio.",
    slots: [
      s("gk", "GK", "GOL", 50, 92),
      s("d1", "DEF", "ZAG", 28, 77),
      s("d2", "DEF", "ZAG", 50, 80),
      s("d3", "DEF", "ZAG", 72, 77),
      s("m1", "MID", "ALA", 10, 50),
      s("m2", "MID", "VOL", 34, 58),
      s("m3", "MID", "MC", 50, 48),
      s("m4", "MID", "MC", 66, 58),
      s("m5", "MID", "ALA", 90, 50),
      s("a1", "ATK", "ATA", 38, 18),
      s("a2", "ATK", "ATA", 62, 18),
    ],
  },
  {
    id: "5-3-2",
    label: "5-3-2",
    desc: "Linha de cinco com laterais recuados, bloco muito baixo.",
    slots: [
      s("gk", "GK", "GOL", 50, 92),
      s("d1", "DEF", "LD", 10, 66),
      s("d2", "DEF", "ZAG", 30, 79),
      s("d3", "DEF", "ZAG", 50, 82),
      s("d4", "DEF", "ZAG", 70, 79),
      s("d5", "DEF", "LE", 90, 66),
      s("m1", "MID", "MC", 30, 48),
      s("m2", "MID", "VOL", 50, 54),
      s("m3", "MID", "MC", 70, 48),
      s("a1", "ATK", "ATA", 38, 18),
      s("a2", "ATK", "ATA", 62, 18),
    ],
  },
  {
    id: "5-4-1",
    label: "5-4-1",
    desc: "Bloco defensivo máximo: cinco atrás, quatro no meio e um atacante de referência.",
    slots: [
      s("gk", "GK", "GOL", 50, 92),
      s("d1", "DEF", "LD", 10, 68),
      s("d2", "DEF", "ZAG", 30, 80),
      s("d3", "DEF", "ZAG", 50, 83),
      s("d4", "DEF", "ZAG", 70, 80),
      s("d5", "DEF", "LE", 90, 68),
      s("m1", "MID", "ME", 16, 46),
      s("m2", "MID", "VOL", 40, 54),
      s("m3", "MID", "MC", 60, 54),
      s("m4", "MID", "MD", 84, 46),
      s("a1", "ATK", "ATA", 50, 16),
    ],
  },
  {
    id: "4-1-4-1",
    label: "4-1-4-1",
    desc: "Volante isolado protegendo a zaga e quatro no meio.",
    slots: [
      s("gk", "GK", "GOL", 50, 92),
      s("d1", "DEF", "LD", 14, 72),
      s("d2", "DEF", "ZAG", 36, 77),
      s("d3", "DEF", "ZAG", 64, 77),
      s("d4", "DEF", "LE", 86, 72),
      s("m1", "MID", "VOL", 50, 62),
      s("m2", "MID", "ME", 14, 42),
      s("m3", "MID", "MC", 38, 44),
      s("m4", "MID", "MC", 62, 44),
      s("m5", "MID", "MD", 86, 42),
      s("a1", "ATK", "ATA", 50, 14),
    ],
  },
];

export const DEFAULT_FORMATION: FormationId = "4-4-2";

export function getFormation(id: FormationId | string | undefined): Formation {
  return FORMATIONS.find((f) => f.id === id) ?? FORMATIONS[0]!;
}

/** Distância conceitual entre linhas — usada para penalidade de fora de posição. */
const LINE_INDEX: Record<MatchPositionGroup, number> = { GK: 0, DEF: 1, MID: 2, ATK: 3 };

export type FitLevel = "ok" | "adaptado" | "ruim";

/** Posição do elenco que ocupa naturalmente cada vaga. */
export function tagPosition(tag: string) {
  if (tag === "GOL" || tag === "ZAG") return tag;
  if (tag === "LD" || tag === "LE" || tag === "ALA") return "LAT";
  return tag === "ATA" || tag === "PD" || tag === "PE" ? "ATA" : "MEI";
}

export function positionFit(
  slot: MatchPositionGroup,
  player: MatchPositionGroup,
  tag?: string,
  position?: string,
): FitLevel {
  if (tag && position) {
    if (tagPosition(tag) === position) return "ok";
    if (slot === player) return "adaptado";
  }
  if (slot === player) return "ok";
  if (slot === "GK" || player === "GK") return "ruim";
  return Math.abs(LINE_INDEX[slot] - LINE_INDEX[player]) === 1 ? "adaptado" : "ruim";
}

/** Multiplicador aplicado ao overall exibido quando o jogador está fora de posição. */
export const FIT_PENALTY: Record<FitLevel, number> = { ok: 1, adaptado: 0.92, ruim: 0.78 };

export const FORMATIONS_LIST: FormationId[] = ["4-4-2", "4-3-3", "4-2-3-1", "3-5-2", "5-3-2", "5-4-1", "4-1-4-1"];
