import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { MatchPlayer } from "@/utils/matchEngine";
import {
  applyStrategy,
  LABELS,
  STRATEGIES,
  TEAM_ROLE_SLOTS,
  type AttackInstructions,
  type DefenseInstructions,
  type GeneralInstructions,
  type SetPieceSlot,
  type TeamInstructions as Instructions,
} from "@/utils/teamInstructions";

/** Botões segmentados no padrão Football Manager. */
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-muted/40 p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              "flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
              value === o.value
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-background hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function opts<T extends string>(map: Record<T, string>) {
  return (Object.keys(map) as T[]).map((value) => ({ value, label: map[value] }));
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
      <div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">{checked ? "Sim" : "Não"}</span>
        <Switch checked={checked} onCheckedChange={onChange} />
      </div>
    </div>
  );
}

function attrOf(p: MatchPlayer, key: "leadership" | "finishing" | "setPiece" | "crossing") {
  const value = p[key];
  if (typeof value === "number") return value;
  return Math.round((p.finishing + p.passing + p.defending) / 3);
}

export function TeamInstructions({
  instructions,
  starters,
  onChange,
  onSave,
}: {
  instructions: Instructions;
  starters: MatchPlayer[];
  onChange: (ins: Instructions) => void;
  onSave: (ins: Instructions) => void;
}) {
  const [tab, setTab] = useState("estrategia");

  const setGeneral = <K extends keyof GeneralInstructions>(key: K, value: GeneralInstructions[K]) =>
    onChange({
      ...instructions,
      strategy: null,
      general: { ...instructions.general, [key]: value },
    });
  const setAttack = <K extends keyof AttackInstructions>(key: K, value: AttackInstructions[K]) =>
    onChange({ ...instructions, strategy: null, attack: { ...instructions.attack, [key]: value } });
  const setDefense = <K extends keyof DefenseInstructions>(key: K, value: DefenseInstructions[K]) =>
    onChange({
      ...instructions,
      strategy: null,
      defense: { ...instructions.defense, [key]: value },
    });
  const setRole = (slot: SetPieceSlot, id: string) =>
    onChange({ ...instructions, roles: { ...instructions.roles, [slot]: id } });

  const save = () => {
    onSave(instructions);
    toast.success("Instruções táticas salvas", {
      description: "O motor de simulação já está aplicando os novos parâmetros.",
    });
  };

  return (
    <Card className="border-border/80">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">Instruções da Equipe</CardTitle>
          {instructions.strategy ? (
            <Badge variant="secondary">
              {STRATEGIES.find((s) => s.id === instructions.strategy)?.name}
            </Badge>
          ) : (
            <Badge variant="outline">Personalizado</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="estrategia" className="text-xs">
              Estratégia
            </TabsTrigger>
            <TabsTrigger value="funcoes" className="text-xs">
              Funções
            </TabsTrigger>
            <TabsTrigger value="geral" className="text-xs">
              Geral
            </TabsTrigger>
            <TabsTrigger value="ataque" className="text-xs">
              Ataque
            </TabsTrigger>
            <TabsTrigger value="defesa" className="text-xs">
              Defesa
            </TabsTrigger>
          </TabsList>

          {/* ---- Estratégia ---- */}
          <TabsContent value="estrategia" className="mt-4 grid gap-2 sm:grid-cols-2">
            {STRATEGIES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onChange(applyStrategy(instructions, s.id))}
                className={cn(
                  "rounded-lg border p-3 text-left transition-colors",
                  instructions.strategy === s.id
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/50 hover:bg-muted/50",
                )}
              >
                <p className="text-sm font-semibold text-foreground">{s.name}</p>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{s.desc}</p>
              </button>
            ))}
          </TabsContent>

          {/* ---- Funções de equipe ---- */}
          <TabsContent value="funcoes" className="mt-4 space-y-3">
            {TEAM_ROLE_SLOTS.map((slot) => {
              const pool = [...starters].sort(
                (a, b) => attrOf(b, slot.attr) - attrOf(a, slot.attr),
              );
              return (
                <div key={slot.slot} className="space-y-1.5">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">
                    {slot.label}
                  </Label>
                  <Select
                    value={instructions.roles[slot.slot] ?? ""}
                    onValueChange={(v) => setRole(slot.slot, v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecionar jogador" />
                    </SelectTrigger>
                    <SelectContent>
                      {pool.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} · {slot.attrLabel} {attrOf(p, slot.attr)}
                          {p.foot ? ` · ${p.foot === "D" ? "destro" : "canhoto"}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">{slot.hint}</p>
                </div>
              );
            })}
          </TabsContent>

          {/* ---- Geral ---- */}
          <TabsContent value="geral" className="mt-4 space-y-4">
            <Segmented
              label="Amplidão do Campo"
              value={instructions.general.width}
              options={opts(LABELS.width)}
              onChange={(v) => setGeneral("width", v)}
            />
            <Segmented
              label="Mentalidade"
              value={instructions.general.mentality}
              options={opts(LABELS.mentality)}
              onChange={(v) => setGeneral("mentality", v)}
            />
            <Segmented
              label="Ritmo de Jogo"
              value={instructions.general.tempo}
              options={opts(LABELS.tempo)}
              onChange={(v) => setGeneral("tempo", v)}
            />
            <Segmented
              label="Fluidez da Formação"
              value={instructions.general.fluidity}
              options={opts(LABELS.fluidity)}
              onChange={(v) => setGeneral("fluidity", v)}
            />
            <Segmented
              label="Ritmo de Trabalho"
              value={instructions.general.workRate}
              options={opts(LABELS.workRate)}
              onChange={(v) => setGeneral("workRate", v)}
              hint="Intensidade alta recupera mais bolas, porém consome fôlego mais rápido."
            />
            <Segmented
              label="Liberdade Criativa"
              value={instructions.general.creativeFreedom}
              options={opts(LABELS.creativeFreedom)}
              onChange={(v) => setGeneral("creativeFreedom", v)}
            />
          </TabsContent>

          {/* ---- Ataque ---- */}
          <TabsContent value="ataque" className="mt-4 space-y-4">
            <Segmented
              label="Estilo de Passe"
              value={instructions.attack.passingStyle}
              options={opts(LABELS.passingStyle)}
              onChange={(v) => setAttack("passingStyle", v)}
            />
            <Segmented
              label="Foco do Ataque"
              value={instructions.attack.focus}
              options={opts(LABELS.focus)}
              onChange={(v) => setAttack("focus", v)}
            />
            <Segmented
              label="Jogadores Avançados"
              value={instructions.attack.finalThird}
              options={opts(LABELS.finalThird)}
              onChange={(v) => setAttack("finalThird", v)}
              hint="Rematar sempre gera volume de chutes de fora; levar até a área cria chances de xG maior."
            />
            <Segmented
              label="Jogo Amplo (Cruzamentos)"
              value={instructions.attack.widePlay}
              options={opts(LABELS.widePlay)}
              onChange={(v) => setAttack("widePlay", v)}
            />
            <Segmented
              label="Construção de Jogo"
              value={instructions.attack.buildUp}
              options={opts(LABELS.buildUp)}
              onChange={(v) => setAttack("buildUp", v)}
            />
            <ToggleRow
              label="Gatilho de Contra-Ataque"
              hint="Transições imediatas quando o adversário se abre."
              checked={instructions.attack.counterTrigger}
              onChange={(v) => setAttack("counterTrigger", v)}
            />
          </TabsContent>

          {/* ---- Defesa ---- */}
          <TabsContent value="defesa" className="mt-4 space-y-4">
            <Segmented
              label="Zona de Pressão"
              value={instructions.defense.pressZone}
              options={opts(LABELS.pressZone)}
              onChange={(v) => setDefense("pressZone", v)}
            />
            <Segmented
              label="Intensidade dos Desarmes"
              value={instructions.defense.tackling}
              options={opts(LABELS.tackling)}
              onChange={(v) => setDefense("tackling", v)}
              hint="Agressivo: +15% de recuperações, +30% de faltas e cartões."
            />
            <Segmented
              label="Altura da Linha Defensiva"
              value={instructions.defense.line}
              options={opts(LABELS.line)}
              onChange={(v) => setDefense("line", v)}
            />
            <ToggleRow
              label="Guardião-Líbero Ativo"
              hint="O goleiro adianta para a meia-lua com a posse de bola."
              checked={instructions.defense.sweeperKeeper}
              onChange={(v) => setDefense("sweeperKeeper", v)}
            />
            <Segmented
              label="Perda de Tempo"
              value={instructions.defense.timeWasting}
              options={opts(LABELS.timeWasting)}
              onChange={(v) => setDefense("timeWasting", v)}
              hint="Alta reduz eventos nos últimos 20 minutos quando você está na frente."
            />
          </TabsContent>
        </Tabs>

        <div className="sticky bottom-0 -mx-6 border-t border-border bg-card/95 px-6 py-3 backdrop-blur">
          <Button className="w-full" onClick={save}>
            Salvar Instruções Táticas
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
