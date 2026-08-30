// Tipos compartilhados do X1 (client-safe): a implementação vive em x1.server.ts.
import type { MatchEvent, Posture, Tactic } from "./types";

export interface X1PublicState {
  matchId: string;
  seq: number;
  minute: number;
  finished: boolean;
  home: { name: string; score: number; shots: number; possession: number };
  away: { name: string; score: number; shots: number; possession: number };
  events: MatchEvent[];
  tactic: Tactic;
  substitutionsUsed: number;
  stake: number;
  settlement: { result: "win" | "loss" | "draw"; payout: number; fee: number } | null;
}

export type X1Command =
  | { type: "SET_POSTURE"; posture: Posture }
  | { type: "SET_FORMATION"; formation: Tactic["formation"] }
  | { type: "SET_INTENSITY"; intensity: number }
  | { type: "SUBSTITUTE"; outPlayerId: string; inPlayerId: string };
