import { useEffect, useState } from "react";

import type { Transaction } from "@/config/economy";

import { generateClub, generateOpponent, generatePlayer, rollTier } from "./generator";
import type { ClubIdentity } from "./identity";
import { readIdbSave, readSyncSave, scanResidual, writeSave } from "./persistence";
import type { Club, Player } from "./types";

export interface GameSave {
  club: Club;
  opponent: Club;
  record: { wins: number; draws: number; losses: number };
  log: string[];
}

let state: GameSave | null = null;
const listeners = new Set<() => void>();

/** Último erro de armazenamento, exibido na interface (nunca reseta o clube). */
let storageError: string | null = null;

export function getStorageError() {
  return storageError;
}

function notify() {
  listeners.forEach((l) => l());
}

function createSave(): GameSave {
  return {
    club: generateClub(),
    opponent: generateOpponent(),
    record: { wins: 0, draws: 0, losses: 0 },
    log: [],
  };
}

function squadCount(save: GameSave | null) {
  return save?.club.squad.length ?? 0;
}

function load(): GameSave {
  if (state) return state;
  const recovered = readSyncSave<GameSave>();
  if (recovered) {
    state = recovered;
    return state;
  }
  state = createSave();
  persist();
  return state;
}

function persist() {
  if (!state) return;
  const { error } = writeSave(state);
  storageError = error ?? null;
}

/**
 * Hidrata do IndexedDB (sem limite de cota) quando ele tem um save
 * mais completo que o encontrado no localStorage.
 */
async function hydrateFromIdb() {
  const stored = await readIdbSave<GameSave>();
  if (!stored) return;
  if (!state || squadCount(stored) > squadCount(state)) {
    state = stored;
    notify();
  }
}

/** Recuperação manual: varre todo o armazenamento por dados anteriores. */
export function restoreResidualSave(): { ok: true; players: number } | { error: string } {
  const residual = scanResidual<GameSave>();
  if (!residual) return { error: "Nenhum backup anterior encontrado neste navegador." };
  if (squadCount(residual) < squadCount(state)) {
    return { error: "O backup encontrado tem menos dados que o clube atual." };
  }
  state = residual;
  persist();
  notify();
  return { ok: true, players: squadCount(residual) };
}

export function getSave(): GameSave {
  return load();
}

export function setSave(updater: (save: GameSave) => GameSave) {
  state = updater(load());
  persist();
  notify();
}

export function resetSave() {
  state = createSave();
  persist();
  notify();
}

/** Hook cliente-side: null até a hidratação para evitar mismatch de SSR. */
export function useGame(): [GameSave | null, typeof setSave] {
  const [snapshot, setSnapshot] = useState<GameSave | null>(null);

  useEffect(() => {
    setSnapshot(getSave());
    const listener = () => setSnapshot({ ...getSave() });
    listeners.add(listener);
    void hydrateFromIdb();
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return [snapshot, setSave];
}

export const SCOUT_COST = 3500;

export function scoutPlayer(): { player: Player; cost: number } | { error: string } {
  const save = load();
  if (save.club.coins < SCOUT_COST) return { error: "Moedas insuficientes." };
  const player = generatePlayer(undefined, rollTier());
  setSave((s) => ({
    ...s,
    club: { ...s.club, coins: s.club.coins - SCOUT_COST, squad: [...s.club.squad, player] },
    log: [`Centro de formação revelou ${player.name} (${player.tier}).`, ...s.log].slice(0, 30),
  }));
  return { player, cost: SCOUT_COST };
}

export function sellPlayer(id: string) {
  setSave((s) => {
    const player = s.club.squad.find((p) => p.id === id);
    if (!player) return s;
    const fee = Math.round(player.value * 0.95); // 5% de taxa queimada
    return {
      ...s,
      club: {
        ...s.club,
        coins: s.club.coins + fee,
        squad: s.club.squad.filter((p) => p.id !== id),
      },
      log: [`${player.name} vendido por ${fee} moedas (taxa 5% queimada).`, ...s.log].slice(0, 30),
    };
  });
}

export const RECOVERY_COST = 1200;

export function recoverSquad() {
  setSave((s) => {
    if (s.club.coins < RECOVERY_COST) return s;
    return {
      ...s,
      club: {
        ...s.club,
        coins: s.club.coins - RECOVERY_COST,
        squad: s.club.squad.map((p) => ({ ...p, stamina: Math.min(100, p.stamina + 30) })),
      },
      log: [`Recuperação física aplicada (-${RECOVERY_COST} moedas).`, ...s.log].slice(0, 30),
    };
  });
}

export function upgradeStadium() {
  setSave((s) => {
    const cost = s.club.stadiumLevel * 8000;
    if (s.club.coins < cost) return s;
    return {
      ...s,
      club: { ...s.club, coins: s.club.coins - cost, stadiumLevel: s.club.stadiumLevel + 1 },
      log: [`Estádio evoluiu para nível ${s.club.stadiumLevel + 1} (-${cost} moedas).`, ...s.log].slice(0, 30),
    };
  });
}

/* ================== Modo X1 (aposta 1v1 com escrow) ================== */

export const X1_STAKES = [1000, 5000, 15000] as const;
/** Taxa da plataforma sobre o pote do vencedor (queima). */
export const X1_FEE_RATE = 0.05;

export interface X1Stats {
  played: number;
  won: number;
  lost: number;
  drawn: number;
  net: number;
}

const EMPTY_X1: X1Stats = { played: 0, won: 0, lost: 0, drawn: 0, net: 0 };

export function getX1Stats(save: GameSave): X1Stats {
  return (save as GameSave & { x1?: X1Stats }).x1 ?? EMPTY_X1;
}

export function getX1Escrow(save: GameSave): number {
  return (save as GameSave & { x1Escrow?: number }).x1Escrow ?? 0;
}

/** Trava a aposta do jogador em escrow (sai do caixa antes da partida). */
export function lockX1Stake(stake: number): { ok: true } | { error: string } {
  const save = load();
  if (getX1Escrow(save) > 0) return { error: "Já existe uma aposta travada." };
  if (save.club.coins < stake) return { error: "Moedas insuficientes para essa aposta." };
  setSave((s) => ({
    ...s,
    club: { ...s.club, coins: s.club.coins - stake },
    x1Escrow: stake,
    log: [`X1: ${stake} moedas travadas em escrow.`, ...s.log].slice(0, 30),
  } as GameSave));
  return { ok: true };
}

export interface X1Settlement {
  payout: number;
  fee: number;
  result: "win" | "loss" | "draw";
}

/**
 * Liquida o X1: vitória leva o pote (2× aposta) menos a taxa queimada,
 * empate devolve a aposta de cada lado, derrota perde o escrow.
 */
export function settleX1(args: {
  stake: number;
  result: "win" | "loss" | "draw";
  opponent: string;
  score: string;
  /** Taxa queimada sobre o pote (default: taxa padrão do X1). */
  feeRate?: number;
}): X1Settlement {
  const { stake, result, opponent, score, feeRate = X1_FEE_RATE } = args;
  const pot = stake * 2;
  const fee = result === "win" ? Math.round(pot * feeRate) : 0;
  const payout = result === "win" ? pot - fee : result === "draw" ? stake : 0;

  setSave((s) => {
    const stats = getX1Stats(s);
    return {
      ...s,
      club: { ...s.club, coins: s.club.coins + payout },
      x1Escrow: 0,
      x1: {
        played: stats.played + 1,
        won: stats.won + (result === "win" ? 1 : 0),
        lost: stats.lost + (result === "loss" ? 1 : 0),
        drawn: stats.drawn + (result === "draw" ? 1 : 0),
        net: stats.net + payout - stake,
      },
      log: [
        result === "win"
          ? `X1 vencido vs ${opponent} (${score}): +${payout} moedas (taxa ${fee} queimada).`
          : result === "draw"
            ? `X1 empatado vs ${opponent} (${score}): aposta devolvida.`
            : `X1 perdido vs ${opponent} (${score}): -${stake} moedas.`,
        ...s.log,
      ].slice(0, 30),
    } as GameSave;
  });

  return { payout, fee, result };
}

/* ================== Identidade do clube ================== */

/** Salva nome, sigla, escudo e cores do clube (reflete em todas as telas). */
export function updateClubIdentity(identity: ClubIdentity) {
  setSave((s) => ({
    ...s,
    club: { ...s.club, name: identity.name, identity },
    log: [`Identidade atualizada: ${identity.name} (${identity.shortTag}).`, ...s.log].slice(0, 30),
  }));
}

/* ================== Carteira: gastos e histórico ================== */

/** Histórico de transações (últimas 50). */
export function getTransactions(save: GameSave): Transaction[] {
  return (save as GameSave & { transactions?: Transaction[] }).transactions ?? [];
}

/**
 * Debita moedas do clube e registra a transação.
 * Retorna erro (sem alterar o estado) quando o saldo é insuficiente.
 */
export function spendCoins(
  amount: number,
  category: string,
  description: string,
): { ok: true; balance: number } | { error: string } {
  const save = load();
  if (save.club.coins < amount) {
    return { error: "Saldo insuficiente de moedas." };
  }
  const balance = save.club.coins - amount;
  setSave((s) => ({
    ...s,
    club: { ...s.club, coins: balance },
    transactions: [
      { type: "EXPENSE", category, amount, timestamp: Date.now() },
      ...getTransactions(s),
    ].slice(0, 50),
    log: [`${description} (-${amount} moedas).`, ...s.log].slice(0, 30),
  } as GameSave));
  return { ok: true, balance };
}

/* ================== Partida oficial (PvE com taxa) ================== */

export function getClubXp(save: GameSave): number {
  return (save as GameSave & { xp?: number }).xp ?? 0;
}

/** Paga a premiação da partida oficial e credita XP do clube. */
export function settleOfficialMatch(args: {
  result: "win" | "loss" | "draw";
  reward: number;
  xp: number;
  opponent: string;
  score: string;
}) {
  const { result, reward, xp, opponent, score } = args;
  setSave((s) => ({
    ...s,
    club: { ...s.club, coins: s.club.coins + reward },
    xp: getClubXp(s) + xp,
    record: {
      wins: s.record.wins + (result === "win" ? 1 : 0),
      draws: s.record.draws + (result === "draw" ? 1 : 0),
      losses: s.record.losses + (result === "loss" ? 1 : 0),
    },
    transactions: reward
      ? [{ type: "INCOME", category: "OFFICIAL_MATCH", amount: reward, timestamp: Date.now() }, ...getTransactions(s)].slice(0, 50)
      : getTransactions(s),
    log: [
      `Partida oficial vs ${opponent} (${score}): +${reward} moedas, +${xp} XP.`,
      ...s.log,
    ].slice(0, 30),
  } as GameSave));
}
