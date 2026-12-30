export type Position = "GOL" | "ZAG" | "LAT" | "MEI" | "ATA";

export type Tier = "base" | "medio" | "craque";

export interface Player {
  id: string;
  name: string;
  position: Position;
  age: number;
  tier: Tier;
  overall: number;
  attributes: {
    pace: number;
    finishing: number;
    passing: number;
    defending: number;
    physical: number;
  };
  stamina: number; // 0-100 condição atual
  wear: number; // desgaste acumulado 0-100
  salary: number;
  value: number;
  /** faixa de potencial exibida e teto real */
  potential?: { min: number; max: number; real: number };
}

export type Posture = "retranca" | "equilibrio" | "ofensivo" | "contra-ataque" | "pressao-alta";

export interface Tactic {
  posture: Posture;
  formation: "4-4-2" | "4-3-3" | "5-3-2" | "3-5-2";
  intensity: number; // 1-10
}

export interface Club {
  id: string;
  name: string;
  coins: number;
  reputation: number;
  stadiumLevel: number;
  squad: Player[];
  tactic: Tactic;
  /** Identidade visual (nome, sigla, escudo, cores) — ausente em saves antigos. */
  identity?: import("./identity").ClubIdentity;
}

export interface MatchEvent {
  minute: number;
  side: "home" | "away" | "neutral";
  type: "gol" | "chance" | "defesa" | "falta" | "cartao" | "lesao" | "info";
  text: string;
}

export interface MatchState {
  minute: number;
  home: { name: string; score: number; shots: number; possession: number };
  away: { name: string; score: number; shots: number; possession: number };
  events: MatchEvent[];
  finished: boolean;
}
