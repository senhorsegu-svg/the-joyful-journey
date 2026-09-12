import { get as idbGet, set as idbSet } from "idb-keyval";

/** Chave principal do save. */
export const SAVE_KEY = "football-nft-save-v1";
/** Espelho de segurança gravado a cada alteração confirmada. */
export const MIRROR_KEY = "club_backup_state";
/** Chave dentro do IndexedDB. */
const IDB_KEY = "football-nft-save";
/** Chaves antigas/legadas que podem conter dados do clube. */
const LEGACY_KEYS = [
  SAVE_KEY,
  MIRROR_KEY,
  `${SAVE_KEY}:backup`,
  "football-nft-save",
  "football-save",
  "club-save",
];

type Dict = Record<string, unknown>;

function isDict(v: unknown): v is Dict {
  return typeof v === "object" && v !== null;
}

/** Um clube reconhecível: tem nome e um elenco em array. */
function looksLikeClub(v: unknown): v is Dict {
  return isDict(v) && typeof v["name"] === "string" && Array.isArray(v["squad"]);
}

export function looksLikeSave(v: unknown): boolean {
  return isDict(v) && looksLikeClub(v["club"]);
}

/** Busca em profundidade o primeiro objeto que pareça um clube. */
function findClub(v: unknown, depth = 0): Dict | null {
  if (depth > 6 || !isDict(v)) return null;
  if (looksLikeClub(v)) return v;
  for (const value of Object.values(v)) {
    const found = findClub(value, depth + 1);
    if (found) return found;
  }
  return null;
}

/** Corta lixo depois do último `}` — resgata JSON truncado. */
function tolerantParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    const end = raw.lastIndexOf("}");
    if (end <= 0) return null;
    try {
      return JSON.parse(raw.slice(0, end + 1));
    } catch {
      return null;
    }
  }
}

/**
 * Reconstrói um save a partir de qualquer payload: aceita saves completos,
 * fragmentos e texto corrompido. Descarta apenas o que estiver ilegível
 * (por exemplo o escudo em dataURL quebrado).
 */
export function sanitizeSave<T>(raw: unknown): T | null {
  const parsed = typeof raw === "string" ? tolerantParse(raw) : raw;
  if (!isDict(parsed)) return null;

  const club = findClub(parsed);
  if (!club) return null;

  const identity = isDict(club["identity"]) ? { ...club["identity"] } : undefined;
  if (identity && typeof identity["crestImage"] !== "string") identity["crestImage"] = null;

  const source = looksLikeSave(parsed) ? (parsed as Dict) : {};
  const record = isDict(source["record"]) ? (source["record"] as Dict) : {};

  return {
    ...source,
    club: {
      ...club,
      ...(identity ? { identity } : {}),
      coins: typeof club["coins"] === "number" ? club["coins"] : 0,
      stadiumLevel: typeof club["stadiumLevel"] === "number" ? club["stadiumLevel"] : 1,
      squad: (club["squad"] as unknown[]).filter(isDict),
    },
    record: {
      wins: typeof record["wins"] === "number" ? record["wins"] : 0,
      draws: typeof record["draws"] === "number" ? record["draws"] : 0,
      losses: typeof record["losses"] === "number" ? record["losses"] : 0,
    },
    log: Array.isArray(source["log"]) ? (source["log"] as string[]) : [],
  } as T;
}

function candidateStrings(): string[] {
  if (typeof window === "undefined") return [];
  const out: string[] = [];
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      for (const key of LEGACY_KEYS) {
        const raw = store.getItem(key);
        if (raw) out.push(raw);
      }
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i);
        if (!key) continue;
        const raw = store.getItem(key);
        if (raw && /"squad"\s*:/.test(raw)) out.push(raw);
      }
    } catch {
      /* armazenamento bloqueado */
    }
  }
  return out;
}

function squadSize(save: unknown): number {
  const club = isDict(save) ? save["club"] : null;
  return isDict(club) && Array.isArray(club["squad"]) ? club["squad"].length : 0;
}

/**
 * Varredura de emergência: procura em localStorage, sessionStorage e chaves
 * legadas/backup o melhor fragmento de clube disponível.
 */
export function scanResidual<T>(): T | null {
  let best: T | null = null;
  for (const raw of candidateStrings()) {
    const candidate = sanitizeSave<T>(raw);
    if (candidate && squadSize(candidate) >= squadSize(best)) best = candidate;
  }
  return best;
}

/** Leitura sincrônica: save principal → espelho → varredura residual. */
export function readSyncSave<T>(): T | null {
  if (typeof window === "undefined") return null;
  for (const key of [SAVE_KEY, MIRROR_KEY, `${SAVE_KEY}:backup`]) {
    try {
      const raw = window.localStorage.getItem(key);
      const parsed = raw ? sanitizeSave<T>(raw) : null;
      if (parsed) return parsed;
    } catch {
      /* tenta próxima chave */
    }
  }
  return scanResidual<T>();
}

/** Leitura do IndexedDB (sem cota apertada). */
export async function readIdbSave<T>(): Promise<T | null> {
  if (typeof window === "undefined") return null;
  try {
    return sanitizeSave<T>(await idbGet(IDB_KEY));
  } catch {
    return null;
  }
}

/**
 * Grava o save no IndexedDB e mantém espelhos no localStorage.
 * Nunca lança: retorna o motivo da falha para a interface avisar.
 */
export function writeSave(save: unknown): { error?: string } {
  if (typeof window === "undefined") return {};
  let error: string | undefined;

  void idbSet(IDB_KEY, save).catch(() => {
    /* IndexedDB indisponível: os espelhos abaixo seguem valendo */
  });

  const payload = JSON.stringify(save);
  const slim = () => {
    const clone = JSON.parse(payload) as Dict;
    const club = clone["club"];
    if (isDict(club) && isDict(club["identity"])) (club["identity"] as Dict)["crestImage"] = null;
    return JSON.stringify(clone);
  };

  for (const key of [SAVE_KEY, MIRROR_KEY]) {
    try {
      window.localStorage.setItem(key, payload);
    } catch {
      try {
        window.localStorage.setItem(key, slim());
      } catch {
        error = "Não foi possível gravar o backup local. Seus dados seguem nesta sessão.";
      }
    }
  }
  return error ? { error } : {};
}
