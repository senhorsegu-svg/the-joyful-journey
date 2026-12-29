import type { MatchSim } from "@/utils/matchEngine";

/** Último lance que ganha animação no campo. */
export function lastChance(sim: MatchSim) {
  return [...sim.events]
    .reverse()
    .find((e) => e.side !== "neutral" && (e.kind === "gol" || e.kind === "defesa" || e.kind === "falta"));
}
