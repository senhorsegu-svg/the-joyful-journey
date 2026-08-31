/** Modos de partida: mesma jogabilidade, regras econômicas diferentes. */
export type MatchMode = "simulation" | "official" | "x1";

export const OFFICIAL_ENTRY_FEE = 10;
/** Parte da taxa/pote retida e queimada pelo ecossistema. */
export const BURN_RATE = 0.1;
export const X1_MATCH_STAKES = [25, 50, 100] as const;

export const OFFICIAL_REWARD = { win: 25, draw: 12, loss: 0 } as const;
export const OFFICIAL_XP = { win: 30, draw: 15, loss: 5 } as const;

export interface MatchModeInfo {
  mode: MatchMode;
  label: string;
  emoji: string;
  description: string;
  consumesContract: boolean;
}

export const MATCH_MODES: Record<MatchMode, MatchModeInfo> = {
  simulation: {
    mode: "simulation",
    label: "Treino Livre",
    emoji: "🧪",
    description: "Grátis. Teste táticas e formações contra a IA. Sem recompensas e sem consumir contratos.",
    consumesContract: false,
  },
  official: {
    mode: "official",
    label: "Partida Oficial",
    emoji: "🏆",
    description: `Taxa de 🪙 ${OFFICIAL_ENTRY_FEE} (10% queimado). Vitória/empate pagam moedas e XP do clube.`,
    consumesContract: true,
  },
  x1: {
    mode: "x1",
    label: "Modo X1",
    emoji: "⚔️",
    description: "Aposta travada dos dois lados. Vencedor leva 90% do pote; 10% é queimado.",
    consumesContract: true,
  },
};

export function isMatchMode(value: unknown): value is MatchMode {
  return value === "simulation" || value === "official" || value === "x1";
}

/** Texto do selo exibido no cabeçalho da arena. */
export function modeBadgeLabel(mode: MatchMode, stake = 0) {
  const info = MATCH_MODES[mode];
  if (mode === "x1") return `${info.emoji} MODO X1 — 🪙 ${stake * 2} POTE`;
  return `${info.emoji} ${info.label.toUpperCase()}`;
}
