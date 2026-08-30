import { useEffect, useState } from "react";

import { generateClub, generateOpponent, generatePlayer, rollTier } from "./generator";
import type { Club, Player } from "./types";

export interface GameSave {
  club: Club;
  opponent: Club;
  record: { wins: number; draws: number; losses: number };
  log: string[];
}

const KEY = "football-nft-save-v1";
let state: GameSave | null = null;
const listeners = new Set<() => void>();

function createSave(): GameSave {
  return {
    club: generateClub(),
    opponent: generateOpponent(),
    record: { wins: 0, draws: 0, losses: 0 },
    log: [],
  };
}

function load(): GameSave {
  if (state) return state;
  if (typeof window !== "undefined") {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      try {
        state = JSON.parse(raw) as GameSave;
        return state;
      } catch {
        /* save corrompido: recria */
      }
    }
  }
  state = createSave();
  persist();
  return state;
}

function persist() {
  if (typeof window !== "undefined" && state) {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  }
}

export function getSave(): GameSave {
  return load();
}

export function setSave(updater: (save: GameSave) => GameSave) {
  state = updater(load());
  persist();
  listeners.forEach((l) => l());
}

export function resetSave() {
  state = createSave();
  persist();
  listeners.forEach((l) => l());
}

/** Hook cliente-side: null até a hidratação para evitar mismatch de SSR. */
export function useGame(): [GameSave | null, typeof setSave] {
  const [snapshot, setSnapshot] = useState<GameSave | null>(null);

  useEffect(() => {
    setSnapshot(getSave());
    const listener = () => setSnapshot({ ...getSave() });
    listeners.add(listener);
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
