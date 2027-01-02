/** Característica natural do jogador: é uma das funções da própria posição, fixa para cada um. */
import type { MatchPlayer } from "./matchEngine";
import { getRole, ROLES, rolesForPlayer, type PlayerRoleId } from "./playerRoles";

export const TRAIT_BONUS = 5;

const OPTIONS: Record<string, PlayerRoleId[]> = {
  GOL: ["gk-tradicional", "gk-libero"],
  ZAG: ["def-destruidor", "def-criativo", "def-equilibrado"],
  LAT: ["def-lateral-defensivo", "def-lateral-atacante"],
  MEI: [
    "mid-combativo",
    "mid-box-to-box",
    "mid-regista",
    "mid-equilibrado",
    "mid-organizador-avancado",
    "mid-meia-avancado",
    "mid-extremo",
    "mid-avancado-lateral",
  ],
  ATA: ["atk-general", "atk-finalizador", "atk-pivo", "atk-segundo-avancado"],
};

/** Sorteio fixo pelo id: não muda o time salvo e nunca sai da posição. */
export function traitOf(position: string, id: string) {
  const options = OPTIONS[position] ?? OPTIONS["MEI"]!;
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return ROLES[options[h % options.length]!];
}

/** Função que o jogador exerce de fato na vaga (a mesma mostrada no seletor). */
export function activeRole(p: MatchPlayer) {
  const options = rolesForPlayer(p.group, p.slotTag);
  const chosen = getRole(p.group, p.role);
  return options.some((r) => r.id === chosen.id) ? chosen : options[0]!;
}

export const hasTraitBonus = (p: MatchPlayer) =>
  !!p.position && activeRole(p).id === traitOf(p.position, p.id).id;

/** Na partida, função igual à característica soma pontos no que a função valoriza. */
export function withTraitBonus(p: MatchPlayer): MatchPlayer {
  if (!hasTraitBonus(p)) return p;
  const { mods } = activeRole(p);
  const strong = (["finishing", "passing", "defending"] as const).filter((k) => mods[k] > 1);
  const next = { ...p };
  for (const k of strong.length ? strong : (["passing", "defending"] as const))
    next[k] = Math.min(99, p[k] + TRAIT_BONUS);
  return next;
}
