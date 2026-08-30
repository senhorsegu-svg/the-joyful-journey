import type { Club } from "./types";

export interface ClubIdentity {
  name: string;
  shortTag: string;
  crestPreset: string;
  crestImage: string | null; // dataURL quando o usuário sobe um arquivo
  primary: string; // hex
  secondary: string; // hex
}

export const MAX_NAME_LENGTH = 25;
export const MAX_CREST_BYTES = 2 * 1024 * 1024;
export const ACCEPTED_CREST_TYPES = ["image/png", "image/jpeg", "image/svg+xml", "image/webp"];

/** Escudos vetoriais fictícios: `path` desenhado em viewBox 0 0 100 100. */
export const CREST_PRESETS: { id: string; label: string; path: string }[] = [
  { id: "shield", label: "Escudo clássico", path: "M50 4 92 18v34c0 24-18 38-42 44C26 90 8 76 8 52V18z" },
  { id: "round", label: "Circular", path: "M50 5a45 45 0 1 0 .1 0z" },
  { id: "crest", label: "Bico duplo", path: "M12 8h76v46L50 96 12 54z" },
  { id: "banner", label: "Flâmula", path: "M14 8h72v70l-36-18-36 18z" },
  { id: "hex", label: "Hexágono", path: "M50 4 90 27v46L50 96 10 73V27z" },
  { id: "diamond", label: "Diamante", path: "M50 4 96 50 50 96 4 50z" },
  { id: "arch", label: "Arco", path: "M50 4c26 0 40 16 40 38v54H10V42C10 20 24 4 50 4z" },
  { id: "spade", label: "Ponta baixa", path: "M10 10h80v52c0 18-16 26-40 34C26 88 10 80 10 62z" },
];

export const DEFAULT_IDENTITY: ClubIdentity = {
  name: "",
  shortTag: "",
  crestPreset: "shield",
  crestImage: null,
  primary: "#0f766e",
  secondary: "#f59e0b",
};

type ClubWithIdentity = Club & { identity?: Partial<ClubIdentity> };

export function autoTag(name: string) {
  const letters = name.replace(/[^A-Za-zÀ-ÿ ]/g, "").trim();
  const words = letters.split(/\s+/).filter(Boolean);
  const tag = words.length >= 3 ? words.slice(0, 3).map((w) => w[0]).join("") : letters.replace(/\s/g, "").slice(0, 3);
  return tag.toUpperCase().padEnd(3, "C").slice(0, 3);
}

/** Identidade efetiva do clube (aplica defaults para saves antigos). */
export function getIdentity(club: Club): ClubIdentity {
  const saved: Partial<ClubIdentity> = (club as ClubWithIdentity).identity ?? {};
  const name = saved.name?.trim() || club.name;
  return {
    ...DEFAULT_IDENTITY,
    ...saved,
    name,
    shortTag: (saved.shortTag || autoTag(name)).toUpperCase().slice(0, 3),
  };
}

export function validateIdentity(identity: ClubIdentity): string | null {
  if (!identity.name.trim()) return "Informe o nome do clube.";
  if (identity.name.trim().length > MAX_NAME_LENGTH) return `Nome deve ter até ${MAX_NAME_LENGTH} caracteres.`;
  if (identity.shortTag.trim().length !== 3) return "A sigla precisa ter exatamente 3 letras.";
  return null;
}

export function crestPath(id: string) {
  return (CREST_PRESETS.find((c) => c.id === id) ?? CREST_PRESETS[0]!).path;
}
