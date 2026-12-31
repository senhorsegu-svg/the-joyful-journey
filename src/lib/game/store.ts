import { openYouthPack, PACK_COST, salePrice, TRAIN_COST, trainSquad } from "./youth";
import { useEffect, useState } from "react";

import type { Transaction } from "@/config/economy";

import { missingPlayers, generateClub, generateOpponent, generatePlayer, rollTier } from "./generator";
import type { ClubIdentity } from "./identity";
import { chooseInitial, readStorage, writeSave, type RecoveryCandidate } from "./persistence";
import type { Club, Player } from "./types";

export interface GameSave {
  club: Club;
  opponent: Club;
  record: { wins: number; draws: number; losses: number };
  log: string[];
  /** treinos já feitos; cada partida oficial libera um */
  trainingsUsed?: number;
  packsOpened?: number;
}

let state: GameSave | null = null;
const listeners = new Set<() => void>();
let initialization: Promise<void> | null = null;
let revision = 0;
let storageStatus: { loading: boolean; saving: boolean; error: string | null } = { loading: true, saving: false, error: null };

function notify() {
  listeners.forEach((l) => l());
}

function topUpSquad(save: GameSave): GameSave {
  const key = `fnft:squad-topup:${save.club.id}`;
  try {
    if (window.localStorage.getItem(key)) return save;
    window.localStorage.setItem(key, "1");
  } catch {
    return save;
  }
  const added = missingPlayers(save.club.squad);
  if (!added.length) return save;
  return { ...save, club: { ...save.club, squad: [...save.club.squad, ...added] } };
}

function createSave(): GameSave {
  const club = generateClub();
  return {
    club,
    opponent: generateOpponent(club.name),
    record: { wins: 0, draws: 0, losses: 0 },
    log: [],
  };
}

function load(): GameSave {
  if (!state) throw new Error("O clube ainda não foi carregado. Tente restaurar os dados anteriores.");
  return state;
}

async function persist() {
  if (!state) return;
  const version = ++revision;
  storageStatus = { ...storageStatus, saving: true };
  notify();
  const result = await writeSave(state);
  if (version === revision) {
    storageStatus = { ...storageStatus, saving: false, error: result.error };
    notify();
  }
  return result;
}

/** Read all sources first: never generate/write a replacement during asynchronous hydration. */
function initialize() {
  if (initialization) return initialization;
  initialization = (async () => {
    try {
      const result = await readStorage();
      const initial = chooseInitial(result);
      state = initial.save;
      if (!state && initial.canCreate) state = createSave();
      // completa uma única vez elencos antigos sem o mínimo por posição
      if (state && !result.errors.length) state = topUpSquad(state);
      storageStatus = {
        loading: false, saving: false,
        error: result.errors.length ? result.errors.join(" ") : !state ? "Há dados anteriores ilegíveis. Nenhum clube novo foi criado. Tente restaurar um backup." : null,
      };
      notify();
      // Migrate a usable save or a genuinely first-time club. Legacy keys stay untouched.
      if (state && !result.errors.length) await persist();
    } catch {
      storageStatus = { loading: false, saving: false, error: "Não foi possível carregar o clube. Seus dados não foram substituídos. Tente restaurar um backup." };
      notify();
    }
  })();
  return initialization;
}

export async function listRecoverySaves() {
  const result = await readStorage();
  if (result.errors.length) {
    storageStatus = { ...storageStatus, error: result.errors.join(" ") };
    notify();
  }
  // Keep all distinct historical states, including clubs with fewer players after a sale.
  const seen = new Set<string>();
  return result.candidates.filter((candidate) => {
    const fingerprint = JSON.stringify(candidate.save);
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });
}

/** The UI shows the exact club/roster/balance before explicit confirmation. */
export async function restoreRecoverySave(candidate: RecoveryCandidate) {
  await initialize();
  if (state) {
    const backup = await persist();
    if (backup?.error) return { error: "Não foi possível preservar o clube atual antes da restauração. Tente salvar novamente." };
  }
  state = candidate.save;
  notify();
  const result = await persist();
  return result?.error ? { error: result.error } : { ok: true as const, players: candidate.save.club.squad.length };
}

export async function retrySave() {
  if (state) return persist();
  initialization = null;
  storageStatus = { ...storageStatus, loading: true };
  notify();
  await initialize();
  return undefined;
}

export function useStorageStatus() {
  const [snapshot, setSnapshot] = useState(storageStatus);
  useEffect(() => {
    const listener = () => setSnapshot(storageStatus);
    listeners.add(listener);
    listener();
    void initialize();
    return () => { listeners.delete(listener); };
  }, []);
  return snapshot;
}

export function getSave(): GameSave {
  return load();
}

export function setSave(updater: (save: GameSave) => GameSave) {
  if (!state) {
    storageStatus = { ...storageStatus, error: "O clube não está disponível. Restaure os dados antes de continuar." };
    notify();
    return;
  }
  state = updater(load());
  void persist();
  notify();
}

export function resetSave() {
  if (!state || typeof window === "undefined" || !window.confirm("Criar um clube novo? O clube atual será preservado no histórico de backups.")) return;
  state = createSave();
  void persist();
  notify();
}

/** Hook cliente-side: null até a hidratação para evitar mismatch de SSR. */
export function useGame(): [GameSave | null, typeof setSave] {
  const [snapshot, setSnapshot] = useState<GameSave | null>(null);

  useEffect(() => {
    const listener = () => setSnapshot(state ? { ...state } : null);
    listeners.add(listener);
    listener();
    void initialize();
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

export function buyYouthPack(): { players: Player[] } | { error: string } {
  const save = load();
  if (save.club.coins < PACK_COST) return { error: "Moedas insuficientes." };
  const players = openYouthPack();
  setSave((s) => ({
    ...s,
    packsOpened: (s.packsOpened ?? 0) + 1,
    club: { ...s.club, coins: s.club.coins - PACK_COST, squad: [...s.club.squad, ...players] },
    log: [`Pacote da base: ${players.map((p) => p.name).join(", ")}.`, ...s.log].slice(0, 30),
  }));
  return { players };
}

export function trainingsAvailable(save: GameSave) {
  const { wins, draws, losses } = save.record;
  return Math.max(0, wins + draws + losses - (save.trainingsUsed ?? 0));
}

export function trainYouth(): { report: string[] } | { error: string } {
  const save = load();
  if (!trainingsAvailable(save)) return { error: "Jogue uma partida oficial para liberar um treino." };
  if (save.club.coins < TRAIN_COST) return { error: "Moedas insuficientes." };
  const { squad, report } = trainSquad(save.club.squad);
  if (!report.length) return { error: "Nenhum jovem com espaço para evoluir." };
  setSave((s) => ({
    ...s,
    trainingsUsed: (s.trainingsUsed ?? 0) + 1,
    club: { ...s.club, coins: s.club.coins - TRAIN_COST, squad },
    log: [`Treino: ${report.join(", ")}.`, ...s.log].slice(0, 30),
  }));
  return { report };
}

export function sellPlayer(id: string) {
  setSave((s) => {
    const player = s.club.squad.find((p) => p.id === id);
    if (!player || s.club.squad.length <= 11) return s;
    const fee = salePrice(player);
    return {
      ...s,
      club: {
        ...s.club,
        coins: s.club.coins + fee,
        squad: s.club.squad.filter((p) => p.id !== id),
      },
      log: [`${player.name} vendido por ${fee} moedas.`, ...s.log].slice(0, 30),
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

// ---------------- apoio ao salvamento na conta ----------------

/** Carrega o salvamento local e devolve o clube atual (ou null se não houver um legível). */
export async function currentSave() {
  await initialize();
  return state;
}

/** Substitui o clube deste navegador pelo que veio da conta, guardando o anterior no histórico. */
export async function adoptSave(save: GameSave) {
  await initialize();
  state = save;
  notify();
  await persist();
}

/** Clube totalmente novo, para uma conta que ainda não tem um. */
export async function startNewClub() {
  await adoptSave(createSave());
  return state!;
}
