import { entries, getMany, setMany } from "idb-keyval";
import { isDict, isPreviousClub, recoverFragments, sanitizeSave } from "./recovery";
import type { GameSave } from "./store";

export const SAVE_KEY = "football-nft-save-v1";
export const MIRROR_KEY = "club_backup_state";
export const IDB_KEY = "football-nft-save";
const HISTORY_KEY = "club_save_history";
const LEGACY_KEYS = [SAVE_KEY, MIRROR_KEY, `${SAVE_KEY}:backup`, "football-nft-save", "football-save", "club-save"];
interface Envelope { state: GameSave; savedAt: number }
export interface RecoveryCandidate { id: string; source: string; save: GameSave; savedAt: number }
export interface StorageRead { current: GameSave | null; candidates: RecoveryCandidate[]; evidence: boolean; errors: string[] }
const relevant = (key: string, raw: string) => LEGACY_KEYS.includes(key) || /club|football|backup|clube|save/i.test(key) && /squad|coins|mach[aã]o|identity/i.test(raw) || /"squad"\s*:|mach[aã]o da gama/i.test(raw);

function candidatesFrom(value: unknown, source: string): RecoveryCandidate[] {
  const timestamp = isDict(value) && typeof value["savedAt"] === "number" ? value["savedAt"] : 0;
  return recoverFragments(value).map((save, index) => ({ id: `${source}:${index}`, source, save, savedAt: timestamp }));
}

/** IndexedDB is authoritative. Reading every legacy source never writes or deletes it. */
export async function readStorage(): Promise<StorageRead> {
  const result: StorageRead = { current: null, candidates: [], evidence: false, errors: [] };
  try {
    const all = await entries();
    for (const [key, value] of all) {
      const source = `IndexedDB · ${String(key)}`;
      const items = Array.isArray(value) ? value.flatMap((v, i) => candidatesFrom(v, `${source} · ${i}`)) : candidatesFrom(value, source);
      if (items.length || [IDB_KEY, MIRROR_KEY, HISTORY_KEY].includes(String(key))) result.evidence = true;
      result.candidates.push(...items);
      if (key === IDB_KEY) result.current = sanitizeSave(value);
    }
  } catch { result.errors.push("Não foi possível ler o armazenamento principal."); }
  if (typeof window !== "undefined") {
    for (const kind of ["localStorage", "sessionStorage"] as const) {
      try {
        const storage = window[kind]; // Access itself can throw a SecurityError.
        for (let i = 0; i < storage.length; i += 1) {
          const key = storage.key(i);
          if (!key || /auth|token|supabase/i.test(key)) continue;
          const raw = storage.getItem(key);
          if (!raw || !relevant(key, raw)) continue;
          result.evidence = true;
          const items = candidatesFrom(raw, `${kind} · ${key}`);
          result.candidates.push(...items);
          if (!result.current && kind === "localStorage" && key === SAVE_KEY) result.current = items[0]?.save ?? null;
        }
      } catch { result.errors.push(`Não foi possível ler ${kind === "localStorage" ? "o backup local" : "os dados desta sessão"}.`); }
    }
  }
  result.candidates.sort((a, b) => Number(isPreviousClub(b.save)) - Number(isPreviousClub(a.save)) || b.savedAt - a.savedAt || b.save.club.squad.length - a.save.club.squad.length);
  return result;
}

/** A corrupt or inaccessible store is never treated as a fresh installation. */
export function chooseInitial(result: StorageRead): { save: GameSave | null; canCreate: boolean } {
  return { save: result.current ?? result.candidates[0]?.save ?? null, canCreate: !result.evidence && result.errors.length === 0 };
}

let queue: Promise<unknown> = Promise.resolve();
/** Atomic primary/mirror/history transaction; sequential snapshots cannot overtake each other. */
export function writeSave(save: GameSave): Promise<{ error: string | null }> {
  let snapshot: GameSave;
  try { snapshot = JSON.parse(JSON.stringify(save)) as GameSave; }
  catch { return Promise.resolve({ error: "Não foi possível preparar os dados para salvar. O clube foi mantido em memória." }); }
  const work = async () => {
    const errors: string[] = [];
    const envelope: Envelope = { state: snapshot, savedAt: Date.now() };
    try {
      const [previous, storedHistory] = await getMany([IDB_KEY, HISTORY_KEY]);
      const history = Array.isArray(storedHistory) ? storedHistory : [];
      const previousSave = sanitizeSave(previous);
      const previousEntry = previousSave ? { state: previousSave, savedAt: isDict(previous) && typeof previous["savedAt"] === "number" ? previous["savedAt"] : 0 } : null;
      await setMany([[IDB_KEY, envelope], [MIRROR_KEY, envelope], [HISTORY_KEY, [...(previousEntry ? [previousEntry] : []), ...history].slice(0, 12)]]);
    } catch { errors.push("Não foi possível salvar no armazenamento principal. O clube permanece em memória."); }
    if (typeof window !== "undefined") {
      try { window.localStorage.setItem(MIRROR_KEY, JSON.stringify(envelope)); }
      catch {
        try {
          const slim = { ...envelope, state: { ...snapshot, club: { ...snapshot.club, identity: snapshot.club.identity ? { ...snapshot.club.identity, crestImage: null } : undefined } } };
          window.localStorage.setItem(MIRROR_KEY, JSON.stringify(slim));
        } catch { errors.push("O espelho de segurança local não pôde ser gravado."); }
      }
    }
    return { error: errors.length ? `${errors.join(" ")} Não feche esta página até tentar salvar novamente.` : null };
  };
  const next = queue.then(work, work);
  queue = next;
  return next;
}
