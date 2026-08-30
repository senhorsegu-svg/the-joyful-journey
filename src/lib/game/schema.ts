// ETAPA 1 — Tipos TypeScript espelhando o schema relacional (docs/SCHEMA.sql).
// Usados como contrato entre o MVP local e o futuro backend PostgreSQL.

import type { Player, Position, Tier } from "./types";

export type DbPosition = "GK" | "DEF" | "MID" | "ATK";
export type PlayerLevel = "BRONZE" | "PRATA" | "OURO";
export type PlayerRarity = "COMUM" | "RARO" | "EPICO" | "LENDARIO";
export type NftStatus = "OFFCHAIN" | "PENDING_MINT" | "MINTED" | "BURNED";
export type DbFormation = "4-4-2" | "4-3-3" | "5-3-2" | "3-5-2" | "5-4-1";
export type X1Status =
  | "MATCHMAKING"
  | "ESCROW_LOCKED"
  | "IN_PROGRESS"
  | "SETTLED"
  | "REFUNDED"
  | "CANCELLED";
export type PaymentStatus = "PENDING" | "ESCROWED" | "PAID_OUT" | "REFUNDED" | "FAILED";

export interface PlayerRow {
  id: string;
  club_id: string | null;
  name: string;
  age: number;
  position: DbPosition;
  speed: number;
  passing: number;
  finishing: number;
  defending: number;
  stamina_attr: number;
  overall: number;
  level: PlayerLevel;
  rarity: PlayerRarity;
  condition: number;
  wear: number;
  salary: number;
  market_value: number;
  nft_status: NftStatus;
  token_id: string | null;
  contract_address: string | null;
  chain_id: number | null;
  minted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClubRow {
  id: string;
  owner_id: string;
  wallet_address: string | null;
  name: string;
  coin_balance: number;
  stadium_level: number;
  academy_level: number;
  reputation: number;
  formation: DbFormation;
  created_at: string;
  updated_at: string;
}

export interface MatchX1Row {
  id: string;
  player1_id: string;
  player2_id: string | null;
  stake_amount: number;
  fee_bps: number;
  fee_amount: number;
  score_home: number | null;
  score_away: number | null;
  winner_club_id: string | null;
  status: X1Status;
  payment_status: PaymentStatus;
  rng_seed: string;
  idempotency_key: string;
  created_at: string;
  settled_at: string | null;
}

export interface CoinLedgerRow {
  id: number;
  club_id: string;
  delta: number;
  reason:
    | "x1_stake"
    | "x1_payout"
    | "x1_refund"
    | "gacha"
    | "salary"
    | "ticket"
    | "transfer"
    | "stadium"
    | "burn";
  match_x1_id: string | null;
  created_at: string;
}

// ---------- Mapeamentos MVP <-> schema ----------

const POSITION_TO_DB: Record<Position, DbPosition> = {
  GOL: "GK",
  ZAG: "DEF",
  LAT: "DEF",
  MEI: "MID",
  ATA: "ATK",
};

const TIER_TO_LEVEL: Record<Tier, PlayerLevel> = {
  base: "BRONZE",
  medio: "PRATA",
  craque: "OURO",
};

export function tierToRarity(tier: Tier, overall: number): PlayerRarity {
  if (tier === "craque") return overall >= 88 ? "LENDARIO" : "EPICO";
  if (tier === "medio") return "RARO";
  return "COMUM";
}

export function toPlayerRow(
  player: Player,
  clubId: string | null,
  now = new Date().toISOString(),
): PlayerRow {
  return {
    id: player.id,
    club_id: clubId,
    name: player.name,
    age: player.age,
    position: POSITION_TO_DB[player.position],
    speed: player.attributes.pace,
    passing: player.attributes.passing,
    finishing: player.attributes.finishing,
    defending: player.attributes.defending,
    stamina_attr: player.attributes.physical,
    overall: player.overall,
    level: TIER_TO_LEVEL[player.tier],
    rarity: tierToRarity(player.tier, player.overall),
    condition: Math.round(player.stamina),
    wear: Math.round(player.wear),
    salary: player.salary,
    market_value: player.value,
    nft_status: "OFFCHAIN",
    token_id: null,
    contract_address: null,
    chain_id: null,
    minted_at: null,
    created_at: now,
    updated_at: now,
  };
}
