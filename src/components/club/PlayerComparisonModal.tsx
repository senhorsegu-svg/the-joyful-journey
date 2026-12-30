import { useMemo, useState } from "react";

import { AttributeBar } from "@/components/club/AttributeBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { playerOverall } from "@/utils/clubTactics";
import type { MatchPlayer } from "@/utils/matchEngine";
import { getRole } from "@/utils/playerRoles";
import { buildProfile, positionLabel, type ContractMap } from "@/utils/playerProfile";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  player: MatchPlayer;
  squad: MatchPlayer[];
  contracts: ContractMap;
  /** Troca a titularidade entre o jogador do perfil e o alvo escolhido. */
  onSwap?: ((otherId: string) => void) | undefined;
  isStarter: boolean;
}

/** Comparador lado a lado entre jogadores da mesma posição. */
export function PlayerComparisonModal({
  open,
  onOpenChange,
  player,
  squad,
  contracts,
  onSwap,
  isStarter,
}: Props) {
  const candidates = useMemo(
    () => squad.filter((p) => p.id !== player.id && p.group === player.group),
    [squad, player],
  );
  const [otherId, setOtherId] = useState<string>(candidates[0]?.id ?? "");
  const other = candidates.find((p) => p.id === otherId) ?? candidates[0];

  const a = buildProfile(player);
  const b = other ? buildProfile(other) : null;
  const ca = contracts[player.id];
  const cb = other ? contracts[other.id] : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Comparar jogadores · {player.position ?? positionLabel(player.group)}</DialogTitle>
          <DialogDescription>
            Compare atributos, contrato e condição entre jogadores da mesma posição.
          </DialogDescription>
        </DialogHeader>

        {!other || !b ? (
          <p className="text-sm text-muted-foreground">Nenhum outro jogador da posição no elenco.</p>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-primary/40 bg-card p-3">
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  {isStarter ? "Titular" : "Jogador A"}
                </p>
                <p className="truncate text-sm font-semibold text-foreground">{player.name}</p>
                <p className="text-[11px] text-muted-foreground">
                  OVR {a.overall} · {a.age} anos · {getRole(player.group, player.role).abbr}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-card p-3">
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Alvo</p>
                <Select value={other.id} onValueChange={setOtherId}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {candidates.map((p) => (
                      <SelectItem key={p.id} value={p.id} className="text-xs">
                        {p.name} · OVR {playerOverall(p)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  OVR {b.overall} · {b.age} anos · {getRole(other.group, other.role).abbr}
                </p>
              </div>
            </div>

            <div className="grid gap-2 rounded-lg border border-border p-3 text-[11px] sm:grid-cols-5">
              <Stat label="OVR" a={a.overall} b={b.overall} />
              <Stat label="Idade" a={a.age} b={b.age} lowerIsBetter />
              <Stat label="Fôlego" a={Math.round(player.stamina)} b={Math.round(other.stamina)} />
              <Stat label="Jogos" a={ca?.matches ?? 0} b={cb?.matches ?? 0} />
              <Stat label="Salário" a={ca?.salary ?? 0} b={cb?.salary ?? 0} lowerIsBetter />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground">{player.name}</p>
                {a.flat.map((item, i) => (
                  <AttributeBar
                    key={item.key}
                    label={item.label}
                    value={item.value}
                    delta={item.value - (b.flat[i]?.value ?? item.value)}
                  />
                ))}
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-foreground">{other.name}</p>
                {b.flat.map((item, i) => (
                  <AttributeBar
                    key={item.key}
                    label={item.label}
                    value={item.value}
                    delta={item.value - (a.flat[i]?.value ?? item.value)}
                  />
                ))}
              </div>
            </div>

            {onSwap ? (
              <Button
                className="w-full"
                onClick={() => {
                  onSwap(other.id);
                  onOpenChange(false);
                }}
              >
                Trocar titularidade com {other.name}
              </Button>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Stat({
  label,
  a,
  b,
  lowerIsBetter,
}: {
  label: string;
  a: number;
  b: number;
  lowerIsBetter?: boolean;
}) {
  const diff = a - b;
  const good = lowerIsBetter ? diff < 0 : diff > 0;
  return (
    <div className="space-y-0.5">
      <p className="text-muted-foreground">{label}</p>
      <p className="flex items-center gap-1 font-semibold text-foreground">
        {a.toLocaleString("pt-BR")} <span className="text-muted-foreground">vs</span> {b.toLocaleString("pt-BR")}
      </p>
      {diff !== 0 ? (
        <Badge variant={good ? "default" : "destructive"} className="px-1 py-0 text-[10px]">
          {diff > 0 ? `+${diff}` : diff}
        </Badge>
      ) : null}
    </div>
  );
}
