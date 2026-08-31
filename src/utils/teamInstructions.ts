/**
 * Instruções da Equipe (estilo Football Manager).
 *
 * Um único objeto serializável descreve estratégia, funções de equipe
 * (capitão + bolas paradas) e as instruções Geral / Ataque / Defesa.
 * `instructionEffects()` traduz tudo em modificadores numéricos consumidos
 * pelo match engine, e `pitchShape()` traduz em posicionamento do campo 2D.
 */

export type FieldWidth = "estreito" | "normal" | "largo";
export type Mentality = "muito-defensivo" | "defensivo" | "normal" | "atacante" | "muito-ofensivo";
export type Tempo = "lento" | "normal" | "rapido";
export type Fluidity = "disciplinado" | "normal" | "aventureiro";
export type WorkRate = "lento" | "normal" | "rapido";
export type CreativeFreedom = "cuidadoso" | "equilibrado" | "arriscado";

export type PassingStyle = "curtos" | "variado" | "direto" | "longo";
export type AttackFocus = "variados" | "ambos-flancos" | "flanco-esquerdo" | "flanco-direito" | "centro";
export type FinalThird = "variado" | "levar-area" | "rematar-sempre";
export type WidePlay = "variado" | "cruzamento-antecipado" | "jogar-cruzamentos" | "levar-area";
export type BuildUp = "lento" | "normal" | "avancado";

export type PressZone = "propria-area" | "meio-campo" | "todo-campo";
export type Tackling = "normal" | "duro" | "agressivo";
export type DefensiveLine = "baixa" | "normal" | "alta";
export type TimeWasting = "baixo" | "normal" | "alto";

export type SetPieceSlot =
  | "captain"
  | "penalty"
  | "freeKickLeft"
  | "freeKickRight"
  | "cornerLeft"
  | "cornerRight";

export type TeamRoles = Record<SetPieceSlot, string | null>;

export interface GeneralInstructions {
  width: FieldWidth;
  mentality: Mentality;
  tempo: Tempo;
  fluidity: Fluidity;
  workRate: WorkRate;
  creativeFreedom: CreativeFreedom;
}

export interface AttackInstructions {
  passingStyle: PassingStyle;
  focus: AttackFocus;
  finalThird: FinalThird;
  widePlay: WidePlay;
  buildUp: BuildUp;
  counterTrigger: boolean;
}

export interface DefenseInstructions {
  pressZone: PressZone;
  tackling: Tackling;
  line: DefensiveLine;
  sweeperKeeper: boolean;
  timeWasting: TimeWasting;
}

export interface TeamInstructions {
  strategy: StrategyId | null;
  general: GeneralInstructions;
  attack: AttackInstructions;
  defense: DefenseInstructions;
  roles: TeamRoles;
}

export const DEFAULT_INSTRUCTIONS: TeamInstructions = {
  strategy: null,
  general: {
    width: "normal",
    mentality: "normal",
    tempo: "normal",
    fluidity: "normal",
    workRate: "normal",
    creativeFreedom: "equilibrado",
  },
  attack: {
    passingStyle: "variado",
    focus: "variados",
    finalThird: "variado",
    widePlay: "variado",
    buildUp: "normal",
    counterTrigger: false,
  },
  defense: {
    pressZone: "meio-campo",
    tackling: "normal",
    line: "normal",
    sweeperKeeper: false,
    timeWasting: "normal",
  },
  roles: {
    captain: null,
    penalty: null,
    freeKickLeft: null,
    freeKickRight: null,
    cornerLeft: null,
    cornerRight: null,
  },
};

// ---------------- estratégias pré-definidas ----------------

export type StrategyId =
  | "canais"
  | "de-tras"
  | "alta-pressao"
  | "segurar-bola"
  | "contra-ataque"
  | "retranca"
  | "ataque-total";

export interface Strategy {
  id: StrategyId;
  name: string;
  desc: string;
  general: GeneralInstructions;
  attack: AttackInstructions;
  defense: DefenseInstructions;
}

const g = (p: Partial<GeneralInstructions>): GeneralInstructions => ({ ...DEFAULT_INSTRUCTIONS.general, ...p });
const a = (p: Partial<AttackInstructions>): AttackInstructions => ({ ...DEFAULT_INSTRUCTIONS.attack, ...p });
const d = (p: Partial<DefenseInstructions>): DefenseInstructions => ({ ...DEFAULT_INSTRUCTIONS.defense, ...p });

export const STRATEGIES: Strategy[] = [
  {
    id: "canais",
    name: "Reproduzir os Canais",
    desc: "Estilo atacante focado em extremos e laterais para cruzamentos frequentes na área.",
    general: g({ width: "largo", mentality: "atacante", tempo: "rapido", workRate: "rapido" }),
    attack: a({ passingStyle: "direto", focus: "ambos-flancos", widePlay: "jogar-cruzamentos", buildUp: "normal" }),
    defense: d({ pressZone: "meio-campo", line: "normal" }),
  },
  {
    id: "de-tras",
    name: "A partir de Trás",
    desc: "Construção paciente com passes curtos desde os zagueiros até o ataque.",
    general: g({ width: "normal", mentality: "normal", tempo: "lento", fluidity: "disciplinado" }),
    attack: a({ passingStyle: "curtos", focus: "variados", finalThird: "levar-area", buildUp: "lento" }),
    defense: d({ pressZone: "meio-campo", line: "normal", sweeperKeeper: true }),
  },
  {
    id: "alta-pressao",
    name: "Alta Pressão",
    desc: "Pressão sufocante no campo adversário para recuperação imediata da posse de bola.",
    general: g({ mentality: "atacante", tempo: "rapido", workRate: "rapido", creativeFreedom: "arriscado" }),
    attack: a({ passingStyle: "curtos", buildUp: "avancado", counterTrigger: true }),
    defense: d({ pressZone: "todo-campo", tackling: "duro", line: "alta", sweeperKeeper: true, timeWasting: "baixo" }),
  },
  {
    id: "segurar-bola",
    name: "Segurar a Bola",
    desc: "Ritmo cadenciado e posse disciplinada para controlar o relógio e evitar chances do rival.",
    general: g({ width: "normal", mentality: "normal", tempo: "lento", fluidity: "disciplinado", workRate: "lento", creativeFreedom: "cuidadoso" }),
    attack: a({ passingStyle: "curtos", finalThird: "levar-area", buildUp: "lento" }),
    defense: d({ pressZone: "meio-campo", line: "normal", timeWasting: "alto" }),
  },
  {
    id: "contra-ataque",
    name: "Contra-Ataque",
    desc: "Bloco compacto aguardando o erro adversário para transições em velocidade máxima.",
    general: g({ width: "estreito", mentality: "defensivo", tempo: "rapido", fluidity: "disciplinado" }),
    attack: a({ passingStyle: "direto", focus: "variados", widePlay: "cruzamento-antecipado", counterTrigger: true }),
    defense: d({ pressZone: "propria-area", tackling: "normal", line: "baixa", timeWasting: "normal" }),
  },
  {
    id: "retranca",
    name: "Retranca",
    desc: "Foco defensivo total, fechando espaços na entrada da área para anular o perigo.",
    general: g({ width: "estreito", mentality: "muito-defensivo", tempo: "lento", fluidity: "disciplinado", creativeFreedom: "cuidadoso" }),
    attack: a({ passingStyle: "longo", finalThird: "variado", buildUp: "lento" }),
    defense: d({ pressZone: "propria-area", tackling: "duro", line: "baixa", timeWasting: "alto" }),
  },
  {
    id: "ataque-total",
    name: "Ataque Total",
    desc: "Intensidade máxima de finalizações e linhas adiantadas para criar o maior volume de gols.",
    general: g({ width: "largo", mentality: "muito-ofensivo", tempo: "rapido", fluidity: "aventureiro", workRate: "rapido", creativeFreedom: "arriscado" }),
    attack: a({ passingStyle: "variado", focus: "variados", finalThird: "rematar-sempre", widePlay: "jogar-cruzamentos", buildUp: "avancado", counterTrigger: true }),
    defense: d({ pressZone: "todo-campo", tackling: "agressivo", line: "alta", sweeperKeeper: true, timeWasting: "baixo" }),
  },
];

export function applyStrategy(ins: TeamInstructions, id: StrategyId): TeamInstructions {
  const s = STRATEGIES.find((x) => x.id === id);
  if (!s) return ins;
  return { ...ins, strategy: id, general: { ...s.general }, attack: { ...s.attack }, defense: { ...s.defense } };
}

// ---------------- tradução para o motor ----------------

export interface InstructionEffects {
  /** bônus de meio-campo (disputa de posse) */
  mid: number;
  /** bônus ofensivo aplicado no poder de finalização */
  atk: number;
  /** bônus defensivo do bloco */
  def: number;
  /** multiplicador de desgaste por minuto */
  drain: number;
  /** multiplicador da frequência de chegadas */
  chance: number;
  /** multiplicador da conversão (chute de fora converte menos) */
  conversion: number;
  /** multiplicador de recuperações de bola (desarmes) */
  tackle: number;
  /** multiplicador de faltas / cartões */
  foul: number;
  /** bônus de contra-ataque quando o gatilho está ligado */
  counter: number;
}

const MENTALITY: Record<Mentality, { mid: number; atk: number; def: number }> = {
  "muito-defensivo": { mid: -6, atk: -10, def: 14 },
  defensivo: { mid: -3, atk: -5, def: 8 },
  normal: { mid: 0, atk: 0, def: 0 },
  atacante: { mid: 4, atk: 7, def: -6 },
  "muito-ofensivo": { mid: 8, atk: 12, def: -12 },
};

export function instructionEffects(ins: TeamInstructions | undefined): InstructionEffects {
  const base: InstructionEffects = {
    mid: 0,
    atk: 0,
    def: 0,
    drain: 1,
    chance: 1,
    conversion: 1,
    tackle: 1,
    foul: 1,
    counter: 0,
  };
  if (!ins) return base;
  const { general, attack, defense } = ins;
  const m = MENTALITY[general.mentality];
  base.mid += m.mid;
  base.atk += m.atk;
  base.def += m.def;

  // Geral
  if (general.width === "largo") {
    base.chance *= 1.06;
    base.def -= 3;
  } else if (general.width === "estreito") {
    base.def += 4;
    base.chance *= 0.95;
  }
  if (general.tempo === "rapido") {
    base.chance *= 1.12;
    base.drain *= 1.12;
  } else if (general.tempo === "lento") {
    base.chance *= 0.88;
    base.mid += 3;
  }
  if (general.fluidity === "aventureiro") {
    base.chance *= 1.07;
    base.def -= 3;
  } else if (general.fluidity === "disciplinado") {
    base.def += 3;
  }
  if (general.workRate === "rapido") {
    base.mid += 4;
    base.tackle *= 1.08;
    base.drain *= 1.18;
  } else if (general.workRate === "lento") {
    base.mid -= 3;
    base.drain *= 0.85;
  }
  if (general.creativeFreedom === "arriscado") {
    base.atk += 4;
    base.def -= 2;
    base.conversion *= 1.05;
  } else if (general.creativeFreedom === "cuidadoso") {
    base.atk -= 2;
    base.def += 2;
  }

  // Ataque
  if (attack.passingStyle === "curtos") base.mid += 5;
  if (attack.passingStyle === "direto") base.chance *= 1.08;
  if (attack.passingStyle === "longo") {
    base.mid -= 4;
    base.chance *= 1.05;
    base.conversion *= 0.92;
  }
  if (attack.focus === "centro") base.conversion *= 1.06;
  if (attack.focus === "ambos-flancos") base.chance *= 1.05;
  if (attack.finalThird === "rematar-sempre") {
    // muito mais volume de chutes, porém de pior qualidade
    base.chance *= 1.3;
    base.conversion *= 0.72;
  } else if (attack.finalThird === "levar-area") {
    // menos chutes precipitados, chances de xG bem maior
    base.chance *= 0.82;
    base.conversion *= 1.28;
  }
  if (attack.widePlay === "jogar-cruzamentos") base.chance *= 1.06;
  if (attack.widePlay === "cruzamento-antecipado") {
    base.chance *= 1.1;
    base.conversion *= 0.94;
  }
  if (attack.widePlay === "levar-area") base.conversion *= 1.1;
  if (attack.buildUp === "avancado") {
    base.atk += 5;
    base.def -= 4;
    base.drain *= 1.1;
  } else if (attack.buildUp === "lento") {
    base.mid += 3;
    base.chance *= 0.94;
  }
  if (attack.counterTrigger) base.counter += 8;

  // Defesa
  if (defense.pressZone === "todo-campo") {
    base.mid += 5;
    base.tackle *= 1.12;
    base.def -= 5;
    base.drain *= 1.2;
  } else if (defense.pressZone === "propria-area") {
    base.def += 8;
    base.mid -= 4;
    base.drain *= 0.9;
  }
  if (defense.tackling === "duro") {
    base.tackle *= 1.07;
    base.foul *= 1.15;
  } else if (defense.tackling === "agressivo") {
    base.tackle *= 1.15; // +15% de roubada de bola
    base.foul *= 1.3; // +30% de faltas e cartões
    base.drain *= 1.05;
  }
  if (defense.line === "alta") {
    base.mid += 3;
    base.def -= 4;
  } else if (defense.line === "baixa") {
    base.def += 6;
    base.mid -= 2;
  }
  if (defense.sweeperKeeper) {
    base.mid += 2;
    base.def -= 2;
  }
  if (defense.timeWasting === "alto") base.drain *= 0.95;

  return base;
}

/** Redução de eventos por minuto ao gastar relógio nos últimos 20' liderando o placar. */
export function timeWastingChanceMul(
  ins: TeamInstructions | undefined,
  minute: number,
  goalDiff: number,
): number {
  if (!ins || minute < 70 || goalDiff <= 0) return 1;
  if (ins.defense.timeWasting === "alto") return 0.5;
  if (ins.defense.timeWasting === "baixo") return 1.05;
  return 0.85;
}

/** Parâmetros visuais do campo 2D derivados das instruções. */
export function pitchShape(ins: TeamInstructions | undefined) {
  const width = ins?.general.width ?? "normal";
  const line = ins?.defense.line ?? "normal";
  return {
    /** multiplicador do espalhamento lateral dos dots */
    spread: width === "largo" ? 1.22 : width === "estreito" ? 0.78 : 1,
    /** deslocamento da linha de zaga (avanço no próprio campo) */
    lineShift: line === "alta" ? 0.16 : line === "baixa" ? -0.07 : 0,
    sweeperKeeper: ins?.defense.sweeperKeeper ?? false,
  };
}

// ---------------- rótulos para UI ----------------

export const LABELS = {
  width: { estreito: "Meio Estreito", normal: "Normal", largo: "Mais Largo" },
  mentality: {
    "muito-defensivo": "Muito Defensivo",
    defensivo: "Defensivo",
    normal: "Normal",
    atacante: "Atacante",
    "muito-ofensivo": "Muito Ofensivo",
  },
  tempo: { lento: "Lento", normal: "Normal", rapido: "Rápido" },
  fluidity: { disciplinado: "Disciplinado", normal: "Normal", aventureiro: "Aventureiro" },
  workRate: { lento: "Lento", normal: "Normal", rapido: "Rápido" },
  creativeFreedom: { cuidadoso: "Cuidadoso", equilibrado: "Equilibrado", arriscado: "Arriscado" },
  passingStyle: { curtos: "Curtos", variado: "Variado", direto: "Direto", longo: "Longo" },
  focus: {
    variados: "Variados",
    "ambos-flancos": "Ambos os Flancos",
    "flanco-esquerdo": "Flanco Esquerdo",
    "flanco-direito": "Flanco Direito",
    centro: "Centro",
  },
  finalThird: {
    variado: "Variado",
    "levar-area": "Levar a Bola até a Área",
    "rematar-sempre": "Rematar Sempre que Possível",
  },
  widePlay: {
    variado: "Variado",
    "cruzamento-antecipado": "Cruzamento Antecipado",
    "jogar-cruzamentos": "Jogar Cruzamentos",
    "levar-area": "Levar a Bola até a Área",
  },
  buildUp: { lento: "Lento", normal: "Normal", avancado: "Avançado" },
  pressZone: { "propria-area": "Própria Área", "meio-campo": "Meio-Campo Defensivo", "todo-campo": "Todo o Campo" },
  tackling: { normal: "Normal", duro: "Duro", agressivo: "Agressivo" },
  line: { baixa: "Baixa", normal: "Normal", alta: "Alta" },
  timeWasting: { baixo: "Baixo", normal: "Normal", alto: "Alto" },
} as const;

export const TEAM_ROLE_SLOTS: {
  slot: SetPieceSlot;
  label: string;
  hint: string;
  attr: "leadership" | "finishing" | "setPiece" | "crossing";
  attrLabel: string;
  foot?: "D" | "E";
}[] = [
  { slot: "captain", label: "Capitão", hint: "Melhora a moral do time sob pressão", attr: "leadership", attrLabel: "Liderança" },
  { slot: "penalty", label: "Marcador de Pênaltis", hint: "Finalização e frieza", attr: "finishing", attrLabel: "Frieza" },
  { slot: "freeKickLeft", label: "Livre Direto à Esquerda", hint: "Destro com bom chute/curva", attr: "setPiece", attrLabel: "Chute/Curva", foot: "D" },
  { slot: "freeKickRight", label: "Livre Direto à Direita", hint: "Canhoto com bom chute/curva", attr: "setPiece", attrLabel: "Chute/Curva", foot: "E" },
  { slot: "cornerLeft", label: "Canto à Esquerda", hint: "Especialista em cruzamentos", attr: "crossing", attrLabel: "Cruzamento" },
  { slot: "cornerRight", label: "Canto à Direita", hint: "Especialista em cruzamentos", attr: "crossing", attrLabel: "Cruzamento" },
];

export const INSTRUCTIONS_STORAGE_KEY = "fnft:team-instructions:v1";

export function loadInstructions(): TeamInstructions {
  if (typeof window === "undefined") return DEFAULT_INSTRUCTIONS;
  try {
    const raw = window.localStorage.getItem(INSTRUCTIONS_STORAGE_KEY);
    if (!raw) return DEFAULT_INSTRUCTIONS;
    const parsed = JSON.parse(raw) as Partial<TeamInstructions>;
    return {
      strategy: parsed.strategy ?? null,
      general: { ...DEFAULT_INSTRUCTIONS.general, ...parsed.general },
      attack: { ...DEFAULT_INSTRUCTIONS.attack, ...parsed.attack },
      defense: { ...DEFAULT_INSTRUCTIONS.defense, ...parsed.defense },
      roles: { ...DEFAULT_INSTRUCTIONS.roles, ...parsed.roles },
    };
  } catch {
    return DEFAULT_INSTRUCTIONS;
  }
}

export function saveInstructions(ins: TeamInstructions) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(INSTRUCTIONS_STORAGE_KEY, JSON.stringify(ins));
}
