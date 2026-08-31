/**
 * Funções táticas individuais (estilo Football Manager).
 *
 * Cada função tem:
 *  - `mods`: multiplicadores de atributo aplicados nos duelos do match engine
 *  - `stamina`: multiplicador de desgaste por minuto
 *  - `behavior`: dicas de movimentação usadas pelo visualizador 2D
 */

import type { MatchPositionGroup } from "./matchEngine";

export type PlayerRoleId =
  // GK
  | "gk-tradicional"
  | "gk-libero"
  // DEF (laterais + zagueiros)
  | "def-lateral-defensivo"
  | "def-lateral-atacante"
  | "def-equilibrado"
  | "def-destruidor"
  | "def-criativo"
  // MID
  | "mid-equilibrado"
  | "mid-combativo"
  | "mid-box-to-box"
  | "mid-regista"
  | "mid-organizador-avancado"
  | "mid-meia-avancado"
  | "mid-extremo"
  | "mid-avancado-lateral"
  // ATK
  | "atk-finalizador"
  | "atk-pivo"
  | "atk-segundo-avancado"
  | "atk-general";

export interface RoleBehavior {
  /** Goleiro adianta até a meia-lua com a bola no pé do time. */
  sweeper?: boolean;
  /** Sobe até a linha de fundo na fase ofensiva. */
  overlap?: boolean;
  /** Fica plantado à frente da zaga, protegendo o bloco. */
  anchor?: boolean;
  /** Corre rente à linha lateral antes de cruzar. */
  hugTouchline?: boolean;
  /** Flutua entre as linhas / corta para dentro. */
  roam?: boolean;
  /** Fica dentro da área, não participa da construção. */
  poacher?: boolean;
}

/** Categoria estrita de vaga: cada função pertence a exatamente uma. */
export type RoleSlot = "GK" | "LATERAL" | "ZAGUEIRO" | "VOLANTE" | "MEIO_CAMPO" | "EXTREMO" | "ATACANTE";

export interface PlayerRole {
  id: PlayerRoleId;
  group: MatchPositionGroup;
  slot: RoleSlot;
  label: string;
  abbr: string;
  description: string;
  mods: { finishing: number; passing: number; defending: number };
  stamina: number;
  behavior: RoleBehavior;
}

/** Vaga exclusiva de cada função (filtro estrito no seletor). */
const SLOT_OF: Record<PlayerRoleId, RoleSlot> = {
  "gk-tradicional": "GK",
  "gk-libero": "GK",
  "def-lateral-defensivo": "LATERAL",
  "def-lateral-atacante": "LATERAL",
  "def-equilibrado": "ZAGUEIRO",
  "def-destruidor": "ZAGUEIRO",
  "def-criativo": "ZAGUEIRO",
  "mid-equilibrado": "VOLANTE",
  "mid-combativo": "VOLANTE",
  "mid-box-to-box": "VOLANTE",
  "mid-regista": "VOLANTE",
  "mid-organizador-avancado": "MEIO_CAMPO",
  "mid-meia-avancado": "MEIO_CAMPO",
  "mid-extremo": "EXTREMO",
  "mid-avancado-lateral": "EXTREMO",
  "atk-finalizador": "ATACANTE",
  "atk-pivo": "ATACANTE",
  "atk-segundo-avancado": "ATACANTE",
  "atk-general": "ATACANTE",
};

const role = (
  id: PlayerRoleId,
  group: MatchPositionGroup,
  label: string,
  abbr: string,
  description: string,
  mods: Partial<PlayerRole["mods"]>,
  stamina = 1,
  behavior: RoleBehavior = {},
): PlayerRole => ({
  id,
  group,
  slot: SLOT_OF[id],
  label,
  abbr,
  description,
  mods: { finishing: 1, passing: 1, defending: 1, ...mods },
  stamina,
  behavior,
});

export const ROLES: Record<PlayerRoleId, PlayerRole> = {
  "gk-tradicional": role(
    "gk-tradicional",
    "GK",
    "Guarda-redes Tradicional",
    "GR-T",
    "Fica fixo na linha do gol e brilha sob a trave (+10% defesa), sem envolvimento ofensivo.",
    { defending: 1.1, passing: 0.95 },
  ),
  "gk-libero": role(
    "gk-libero",
    "GK",
    "Guardião-Líbero",
    "Líbero",
    "Sai da área para cortar bolas em profundidade e ajuda na saída de bola (+15% passe).",
    { passing: 1.15, defending: 1.02 },
    1.05,
    { sweeper: true },
  ),
  "def-lateral-defensivo": role(
    "def-lateral-defensivo",
    "DEF",
    "Defesa Lateral",
    "LAT-D",
    "Marcação estrita, raramente passa do meio-campo (+15% desarme).",
    { defending: 1.15, passing: 0.97 },
    0.95,
  ),
  "def-lateral-atacante": role(
    "def-lateral-atacante",
    "DEF",
    "Lateral Atacante",
    "LAT-A",
    "Cobre todo o corredor, avança para cruzar (+15% ataque) mas deixa espaço nas costas e gasta mais fôlego.",
    { finishing: 1.15, passing: 1.08, defending: 0.9 },
    1.3,
    { overlap: true, hugTouchline: true },
  ),
  "def-equilibrado": role(
    "def-equilibrado",
    "DEF",
    "Defesa Equilibrado",
    "ZAG",
    "Zagueiro tradicional, posicionamento regular e poucas surpresas.",
    {},
  ),
  "def-destruidor": role(
    "def-destruidor",
    "DEF",
    "Destruidor de Jogo",
    "DEST",
    "Combate físico e interceptações duras (+15% desarme), com maior risco de faltas.",
    { defending: 1.15, passing: 0.9 },
    1.1,
  ),
  "def-criativo": role(
    "def-criativo",
    "DEF",
    "Defesa Criativo",
    "ZAG-C",
    "Inicia transições com lançamentos e passes verticais (+20% passe).",
    { passing: 1.2, defending: 0.98 },
  ),
  "mid-equilibrado": role("mid-equilibrado", "MID", "Médio Equilibrado", "MC", "Versátil na transição, sem extremos.", {}),
  "mid-combativo": role(
    "mid-combativo",
    "MID",
    "Médio Combativo",
    "CÃO",
    "Plantado à frente da zaga, protege a área e faz desarmes simples (+20% interceptação).",
    { defending: 1.2, finishing: 0.9 },
    0.95,
    { anchor: true },
  ),
  "mid-box-to-box": role(
    "mid-box-to-box",
    "MID",
    "Médio Costa-a-Costa",
    "B2B",
    "Corre o campo todo (+10% ataque e defesa) consumindo 1.3x mais fôlego.",
    { finishing: 1.1, defending: 1.1 },
    1.3,
    { roam: true },
  ),
  "mid-regista": role(
    "mid-regista",
    "MID",
    "Organizador de Jogo",
    "REG",
    "Dita o ritmo recuado com passes curtos e lançamentos precisos (+20% passe).",
    { passing: 1.2 },
    0.95,
    { anchor: true },
  ),
  "mid-organizador-avancado": role(
    "mid-organizador-avancado",
    "MID",
    "Organizador Avançado",
    "ORG-A",
    "Quebra linhas com passes de ruptura e infiltra na entrada da área.",
    { passing: 1.15, finishing: 1.08 },
    1.15,
    { roam: true },
  ),
  "mid-meia-avancado": role(
    "mid-meia-avancado",
    "MID",
    "Meia Avançado",
    "MEI-A",
    "Infiltra na área e finaliza da meia-lua (+18% finalização).",
    { finishing: 1.18, passing: 1.05, defending: 0.92 },
    1.2,
    { roam: true },
  ),
  "mid-extremo": role(
    "mid-extremo",
    "MID",
    "Extremo",
    "EXT",
    "Colado à linha lateral, usa velocidade para driblar e cruzar (+20% cruzamento).",
    { finishing: 1.12, passing: 1.12, defending: 0.9 },
    1.2,
    { hugTouchline: true },
  ),
  "mid-avancado-lateral": role(
    "mid-avancado-lateral",
    "MID",
    "Avançado Lateral",
    "AV-L",
    "Corta da ponta para dentro para finalizar ou tabelar na entrada da área.",
    { finishing: 1.18, passing: 1.05, defending: 0.9 },
    1.15,
    { roam: true },
  ),
  "atk-finalizador": role(
    "atk-finalizador",
    "ATK",
    "Finalizador",
    "FIN",
    "Vive dentro da área (+25% finalização) e não volta para marcar.",
    { finishing: 1.25, passing: 0.85, defending: 0.8 },
    0.95,
    { poacher: true },
  ),
  "atk-pivo": role(
    "atk-pivo",
    "ATK",
    "Referência (Pivô)",
    "PIVÔ",
    "Segura a bola de costas para a zaga e aciona companheiros (+20% retenção).",
    { finishing: 1.08, passing: 1.2 },
    1.05,
  ),
  "atk-segundo-avancado": role(
    "atk-segundo-avancado",
    "ATK",
    "Segundo Avançado",
    "2º AV",
    "Flutua entre as linhas, recua para tabelar e puxar marcação (+15% dribles e assistências).",
    { finishing: 1.12, passing: 1.15 },
    1.15,
    { roam: true },
  ),
  "atk-general": role(
    "atk-general",
    "ATK",
    "General Forward",
    "GEN",
    "Atacante móvel e versátil: finaliza e se movimenta pelos dois lados do campo.",
    { finishing: 1.15, passing: 1.08, defending: 1.05 },
    1.25,
    { roam: true },
  ),
};

export const ROLES_BY_GROUP: Record<MatchPositionGroup, PlayerRole[]> = {
  GK: [],
  DEF: [],
  MID: [],
  ATK: [],
};
for (const r of Object.values(ROLES)) ROLES_BY_GROUP[r.group].push(r);

/** Funções por vaga estrita: zagueiro nunca vê função de lateral. */
export const ROLES_BY_SLOT: Record<RoleSlot, PlayerRole[]> = {
  GK: [],
  LATERAL: [],
  ZAGUEIRO: [],
  VOLANTE: [],
  MEIO_CAMPO: [],
  EXTREMO: [],
  ATACANTE: [],
};
for (const r of Object.values(ROLES)) ROLES_BY_SLOT[r.slot].push(r);

const SLOTS_OF_GROUP: Record<MatchPositionGroup, RoleSlot[]> = {
  GK: ["GK"],
  DEF: ["ZAGUEIRO", "LATERAL"],
  MID: ["VOLANTE", "MEIO_CAMPO", "EXTREMO"],
  ATK: ["ATACANTE"],
};

const TAG_SLOT: Record<string, RoleSlot> = {
  GOL: "GK",
  GK: "GK",
  LD: "LATERAL",
  LE: "LATERAL",
  LB: "LATERAL",
  RB: "LATERAL",
  ALA: "LATERAL",
  ZAG: "ZAGUEIRO",
  CB: "ZAGUEIRO",
  LIB: "ZAGUEIRO",
  VOL: "VOLANTE",
  CDM: "VOLANTE",
  MC: "MEIO_CAMPO",
  MEI: "MEIO_CAMPO",
  MOC: "MEIO_CAMPO",
  CAM: "MEIO_CAMPO",
  MD: "EXTREMO",
  ME: "EXTREMO",
  PD: "EXTREMO",
  PE: "EXTREMO",
  LW: "EXTREMO",
  RW: "EXTREMO",
  ATA: "ATACANTE",
  ST: "ATACANTE",
  CF: "ATACANTE",
};

/** Deduz a vaga estrita a partir da sigla da formação (ZAG, LD, VOL...). */
export function slotFromTag(group: MatchPositionGroup, tag?: string | undefined): RoleSlot | null {
  const slot = tag ? TAG_SLOT[tag.toUpperCase()] : undefined;
  if (slot && SLOTS_OF_GROUP[group].includes(slot)) return slot;
  return null;
}

/** Opções de função válidas para o jogador (estritas quando a vaga é conhecida). */
export function rolesForPlayer(
  group: MatchPositionGroup,
  tag?: string | undefined,
): PlayerRole[] {
  const slot = slotFromTag(group, tag);
  if (slot) return ROLES_BY_SLOT[slot];
  return SLOTS_OF_GROUP[group].flatMap((s) => ROLES_BY_SLOT[s]);
}

export const DEFAULT_ROLE: Record<MatchPositionGroup, PlayerRoleId> = {
  GK: "gk-tradicional",
  DEF: "def-equilibrado",
  MID: "mid-equilibrado",
  ATK: "atk-finalizador",
};

/** Função padrão de cada vaga estrita. */
export const DEFAULT_ROLE_BY_SLOT: Record<RoleSlot, PlayerRoleId> = {
  GK: "gk-tradicional",
  LATERAL: "def-lateral-defensivo",
  ZAGUEIRO: "def-equilibrado",
  VOLANTE: "mid-equilibrado",
  MEIO_CAMPO: "mid-organizador-avancado",
  EXTREMO: "mid-extremo",
  ATACANTE: "atk-finalizador",
};

export function getRole(group: MatchPositionGroup, id?: PlayerRoleId): PlayerRole {
  const found = id ? ROLES[id] : undefined;
  if (found && found.group === group) return found;
  return ROLES[DEFAULT_ROLE[group]];
}

export function roleMod(
  group: MatchPositionGroup,
  id: PlayerRoleId | undefined,
  key: keyof PlayerRole["mods"],
) {
  return getRole(group, id).mods[key];
}
