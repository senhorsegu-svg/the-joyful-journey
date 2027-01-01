import { chemistry } from "@/utils/chemistry";
import { Avatar, frameFor } from "@/components/art/PlayerArt";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { playerOverall, shirtNumber, shortName } from "@/utils/clubTactics";
import { FIT_PENALTY, positionFit, type Formation, type FormationSlot } from "@/utils/formations";
import type { MatchPlayer } from "@/utils/matchEngine";
import { getRole } from "@/utils/playerRoles";

interface Props {
  formation: Formation;
  squad: MatchPlayer[];
  starters: string[];
  bench: string[];
  /** Troca de posição entre duas vagas de titular (índices na formação). */
  onSwapStarters: (a: number, b: number) => void;
  /** Substituição: vaga de titular ↔ jogador do banco. */
  onSubstitute: (slotIndex: number, benchId: string) => void;
  /** Abre o perfil detalhado do jogador. */
  onProfile?: ((playerId: string) => void) | undefined;
}

export function FormationPitch({
  formation,
  squad,
  starters,
  bench,
  onSwapStarters,
  onSubstitute,
  onProfile,
}: Props) {
  const byId = new Map(squad.map((p) => [p.id, p]));
  const [selected, setSelected] = useState<number | null>(null);
  const [subFor, setSubFor] = useState<number | null>(null);

  const handleTokenClick = (index: number) => {
    if (selected === null) {
      setSelected(index);
      return;
    }
    if (selected === index) {
      setSelected(null);
      return;
    }
    onSwapStarters(selected, index);
    setSelected(null);
  };

  const slotPlayer = (i: number) => byId.get(starters[i] ?? "");
  const chem = chemistry(
    formation.slots.map((_, i) => slotPlayer(i)).filter((p): p is MatchPlayer => !!p),
    formation.id,
  );

  return (
    <div className="space-y-3">
      <div
        className="relative mx-auto aspect-[3/4] w-full max-w-[600px] lg:aspect-auto lg:h-[calc(100dvh-19.5rem)] lg:min-h-[530px] overflow-hidden rounded-2xl border border-primary/40 shadow-[0_0_60px_-24px_hsl(var(--primary))]"
        style={{
          background:
            "radial-gradient(circle at 50% 0%, rgba(157,77,255,0.45), transparent 55%), repeating-linear-gradient(180deg, #121a45 0 8.33%, #0d1336 8.33% 16.66%)",
        }}
      >
        {/* linhas do campo */}
        <div className="pointer-events-none absolute inset-3 rounded-lg border border-[#c7a2ff]/30" />
        <div className="pointer-events-none absolute left-3 right-3 top-1/2 h-px bg-[#c7a2ff]/30" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[18%] w-[18%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#c7a2ff]/30" />
        <div className="pointer-events-none absolute bottom-3 left-1/2 h-[16%] w-[44%] -translate-x-1/2 border border-[#c7a2ff]/30" />
        <div className="pointer-events-none absolute top-3 left-1/2 h-[16%] w-[44%] -translate-x-1/2 border border-[#c7a2ff]/30" />

        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {chem.links.map(([a, b]) => {
            const from = formation.slots[a]!;
            const to = formation.slots[b]!;
            const score = (chem.scores[a]! + chem.scores[b]!) / 2;
            return (
              <line
                key={`${a}-${b}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={score >= 8 ? "#34d399" : score >= 5 ? "#ffc86b" : "#fb7185"}
                strokeWidth="0.5"
                opacity="0.75"
              />
            );
          })}
        </svg>

        {formation.slots.map((slot, i) => {
          const player = slotPlayer(i);
          if (!player) return null;
          return (
            <PlayerToken
              key={slot.key}
              slot={slot}
              player={player}
              number={shirtNumber(squad, player.id)}
              selected={selected === i}
              dimmed={selected !== null && selected !== i}
              onClick={() => handleTokenClick(i)}
              onSubstitute={() => {
                setSelected(null);
                setSubFor(i);
              }}
              onProfile={onProfile ? () => onProfile(player.id) : undefined}
              onDropToken={(from) => {
                if (from !== i) onSwapStarters(from, i);
                setSelected(null);
              }}
              index={i}
            />
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Clique em dois titulares para trocar de posição (ou arraste um sobre o outro). Use o botão{" "}
        <span className="font-medium text-foreground">↔</span> no token para substituir por um
        reserva.
      </p>

      <SubstituteDialog
        open={subFor !== null}
        onOpenChange={(o) => setSubFor(o ? subFor : null)}
        slot={subFor !== null ? formation.slots[subFor] : undefined}
        out={subFor !== null ? slotPlayer(subFor) : undefined}
        bench={bench.map((id) => byId.get(id)).filter((p): p is MatchPlayer => !!p)}
        squad={squad}
        onPick={(benchId) => {
          if (subFor !== null) onSubstitute(subFor, benchId);
          setSubFor(null);
        }}
      />
    </div>
  );
}

function PlayerToken({
  slot,
  player,
  number,
  selected,
  dimmed,
  onClick,
  onSubstitute,
  onProfile,
  onDropToken,
  index,
}: {
  slot: FormationSlot;
  player: MatchPlayer;
  number: number;
  selected: boolean;
  dimmed: boolean;
  onClick: () => void;
  onSubstitute: () => void;
  onProfile?: (() => void) | undefined;
  onDropToken: (from: number) => void;
  index: number;
}) {
  const fit = positionFit(slot.group, player.group, slot.tag, player.position);
  const role = getRole(player.group, player.role);
  const overall = Math.round(playerOverall(player) * FIT_PENALTY[fit]);

  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
      draggable
      onDragStart={(e) => e.dataTransfer.setData("text/plain", String(index))}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const from = Number(e.dataTransfer.getData("text/plain"));
        if (!Number.isNaN(from)) onDropToken(from);
      }}
    >
      <div
        className={cn(
          "flex w-[66px] flex-col sm:w-[84px] items-center gap-1 transition-opacity",
          dimmed && "opacity-55",
        )}
      >
        <button
          type="button"
          onClick={onClick}
          className={cn(
            "w-[60px] sm:w-[78px] rounded-lg bg-gradient-to-b p-[2px] shadow-[0_0_18px_rgba(157,77,255,0.45)] transition-transform hover:scale-110",
            frameFor(overall),
            selected && "ring-2 ring-white",
          )}
          title={`${player.name} · ${slot.tag} · ${role.label}${fit !== "ok" ? " · fora de posição" : ""}`}
          aria-label={`${number} ${player.name}, força ${overall}, ${slot.tag}`}
        >
          <span className="relative block rounded-[6px] bg-[#0b0f26] pb-0.5">
            <span className="absolute left-1 top-0 font-display text-[13px] font-black text-white">
              {overall}
            </span>
            <Avatar id={player.id} className="mx-auto h-10 w-10 translate-x-1" />
            <span className="block truncate px-0.5 text-[10px] font-bold uppercase leading-tight text-white">
              {shortName(player.name)}
            </span>
            <span
              className={cn(
                "block text-[9px] leading-tight",
                fit === "ok"
                  ? "text-[#c7a2ff]"
                  : fit === "adaptado"
                    ? "text-amber-300"
                    : "text-red-400",
              )}
            >
              {slot.tag} · {role.abbr}
            </span>
            <span className="hidden grid-cols-3 px-1 text-[9px] tabular-nums text-white/80 sm:grid">
              <span>
                {player.finishing}
                <i className="block text-[8px] not-italic text-[#9d4dff]">FIN</i>
              </span>
              <span>
                {player.passing}
                <i className="block text-[8px] not-italic text-[#9d4dff]">PAS</i>
              </span>
              <span>
                {player.defending}
                <i className="block text-[8px] not-italic text-[#9d4dff]">DEF</i>
              </span>
            </span>
          </span>
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onSubstitute}
            className="rounded bg-primary/25 px-1.5 text-[10px] font-bold text-[#f0f4ff] hover:bg-primary/50"
            title="Substituir por reserva"
          >
            ↔
          </button>
          {onProfile ? (
            <button
              type="button"
              onClick={onProfile}
              className="rounded bg-slate-800/80 px-1.5 text-[10px] font-bold text-[#f0f4ff] hover:bg-slate-700"
              title="Ver perfil do jogador"
            >
              i
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SubstituteDialog({
  open,
  onOpenChange,
  slot,
  out,
  bench,
  squad,
  onPick,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  slot: FormationSlot | undefined;
  out: MatchPlayer | undefined;
  bench: MatchPlayer[];
  squad: MatchPlayer[];
  onPick: (id: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Substituição rápida</DialogTitle>
          <DialogDescription>
            {out ? `Sai ${out.name}` : "Escolha o reserva"} {slot ? `· vaga ${slot.tag}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
          {bench.map((p) => {
            const fit = slot ? positionFit(slot.group, p.group) : "ok";
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onPick(p.id)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-border p-2 text-left transition-colors hover:border-primary hover:bg-muted/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    #{shirtNumber(squad, p.id)} {p.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {p.position ?? p.group} · {getRole(p.group, p.role).label}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {fit !== "ok" ? (
                    <Badge
                      variant={fit === "ruim" ? "destructive" : "secondary"}
                      className="text-[10px]"
                    >
                      {fit === "ruim" ? "fora de posição" : "adaptado"}
                    </Badge>
                  ) : null}
                  <Badge className="text-[11px]">{playerOverall(p)}</Badge>
                </div>
              </button>
            );
          })}
          {bench.length === 0 ? (
            <p className="text-sm text-muted-foreground">Banco vazio.</p>
          ) : null}
        </div>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
      </DialogContent>
    </Dialog>
  );
}

/** Banco de reservas com barras de fôlego. */
export function BenchPanel({
  bench,
  squad,
  onPromote,
  onProfile,
}: {
  bench: MatchPlayer[];
  squad: MatchPlayer[];
  onPromote?: (id: string) => void;
  onProfile?: ((id: string) => void) | undefined;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {bench.map((p, i) => (
        <div key={p.id} className="rounded-lg border border-border bg-card p-2">
          <div className="flex items-center justify-between gap-2">
            {onProfile ? (
              <button
                type="button"
                onClick={() => onProfile(p.id)}
                className="truncate text-left text-sm font-medium text-foreground underline-offset-2 hover:underline"
              >
                #{shirtNumber(squad, p.id)} {shortName(p.name)}
              </button>
            ) : (
              <p className="truncate text-sm font-medium text-foreground">
                #{shirtNumber(squad, p.id)} {shortName(p.name)}
              </p>
            )}
            <Badge variant={i < 7 ? "default" : "outline"} className="text-[10px]">
              {i < 7 ? `Banco ${i + 1}` : "Reserva"}
            </Badge>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {p.position ?? p.group} · {getRole(p.group, p.role).abbr} · OVR {playerOverall(p)}
          </p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${Math.round(p.stamina)}%` }}
            />
          </div>
          {onPromote ? (
            <Button
              variant="ghost"
              size="sm"
              className="mt-1 h-6 w-full text-[11px]"
              onClick={() => onPromote(p.id)}
            >
              Promover ao banco 1
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
