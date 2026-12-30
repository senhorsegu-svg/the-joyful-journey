import { useState } from "react";

import { AttributeBar } from "@/components/club/AttributeBar";
import { PlayerComparisonModal } from "@/components/club/PlayerComparisonModal";
import { RoleSelector } from "@/components/lineup/RoleSelector";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { shirtNumber } from "@/utils/clubTactics";
import type { MatchPlayer } from "@/utils/matchEngine";
import { getRole, type PlayerRoleId } from "@/utils/playerRoles";
import {
  buildProfile,
  positionLabel,
  RENEWAL_OPTIONS,
  renewalCost,
  type ContractMap,
} from "@/utils/playerProfile";

const TIER_CLASS = {
  Bronze: "bg-amber-700/30 text-amber-300 border-amber-700/50",
  Prata: "bg-slate-400/20 text-slate-200 border-slate-400/40",
  Ouro: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",
  Craque: "bg-primary/20 text-primary border-primary/50",
} as const;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  player: MatchPlayer | null;
  squad: MatchPlayer[];
  contracts: ContractMap;
  isStarter: boolean;
  onRenew: (playerId: string, games: number) => void;
  onRelease?: ((playerId: string) => void) | undefined;
  onList?: ((playerId: string) => void) | undefined;
  onSwap?: ((otherId: string) => void) | undefined;
  onChangeRole?: ((playerId: string, role: PlayerRoleId) => void) | undefined;
}

/** Perfil completo do jogador: atributos, contrato, NFT e comparador. */
export function PlayerProfileModal({
  open,
  onOpenChange,
  player,
  squad,
  contracts,
  isStarter,
  onRenew,
  onRelease,
  onList,
  onSwap,
  onChangeRole,
}: Props) {
  const [comparing, setComparing] = useState(false);
  if (!player) return null;

  const profile = buildProfile(player);
  const contract = contracts[player.id];
  const role = getRole(player.group, player.role);
  const initials = player.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="sr-only">{player.name}</DialogTitle>
            <DialogDescription className="sr-only">Perfil completo, contrato e dados de NFT.</DialogDescription>
          </DialogHeader>

          {/* Header */}
          <div className="flex items-start gap-3">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border-2 border-emerald-400/60 bg-slate-950 text-xl font-bold text-emerald-100">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-bold leading-tight text-foreground">
                #{shirtNumber(squad, player.id)} {player.name}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {profile.age} anos · {profile.nationality} · {profile.foot} · {role.label}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Badge className="text-[11px]">OVR {profile.overall}</Badge>
                <Badge variant="outline" className={cn("text-[10px]", TIER_CLASS[profile.tier])}>
                  {profile.tier}
                </Badge>
                <Badge variant="secondary" className="text-[10px]">
                  {player.position ?? positionLabel(player.group)}
                  {profile.secondary.length ? ` · ${profile.secondary.join(" / ")}` : ""}
                </Badge>
                <Badge variant={isStarter ? "default" : "outline"} className="text-[10px]">
                  {isStarter ? "TIT" : "RES"}
                </Badge>
              </div>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <AttributeBar label="Condição física" value={Math.round(player.stamina)} />
            <p className="self-end text-[11px] text-muted-foreground">
              Moral: {profile.moraleIcon} {profile.moraleLabel}
            </p>
          </div>

          <Tabs defaultValue="atributos">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="atributos" className="text-xs">
                Atributos
              </TabsTrigger>
              <TabsTrigger value="contrato" className="text-xs">
                Contrato
              </TabsTrigger>
              <TabsTrigger value="nft" className="text-xs">
                NFT / Mercado
              </TabsTrigger>
            </TabsList>

            <TabsContent value="atributos" className="mt-3 space-y-4">
              {profile.groups.map((g) => (
                <div key={g.label} className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{g.label}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {g.items.map((item) => (
                      <AttributeBar key={item.key} label={item.label} value={item.value} />
                    ))}
                  </div>
                </div>
              ))}
              {onChangeRole ? (
                <>
                  <Separator />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-foreground">Função tática</p>
                    <RoleSelector player={player} onChange={(r) => onChangeRole(player.id, r)} />
                  </div>
                </>
              ) : null}
            </TabsContent>

            <TabsContent value="contrato" className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-border p-3">
                  <p className="text-[11px] text-muted-foreground">Contrato restante</p>
                  <p className="text-lg font-bold text-foreground">
                    {contract?.gamesLeft ?? 0} / {contract?.gamesTotal ?? 0} jogos
                  </p>
                  {contract && contract.gamesLeft <= 5 ? (
                    <Badge variant="destructive" className="mt-1 text-[10px]">
                      Contrato acabando
                    </Badge>
                  ) : null}
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-[11px] text-muted-foreground">Salário por partida</p>
                  <p className="text-lg font-bold text-foreground">
                    {(contract?.salary ?? 0).toLocaleString("pt-BR")} moedas
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {contract?.matches ?? 0} partidas pelo clube
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {RENEWAL_OPTIONS.map((opt) => (
                  <Button
                    key={opt.games}
                    variant="outline"
                    size="sm"
                    onClick={() => onRenew(player.id, opt.games)}
                  >
                    Renovar {opt.label} ·{" "}
                    {contract ? renewalCost(contract, opt.games).toLocaleString("pt-BR") : 0} moedas
                  </Button>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="nft" className="mt-3 space-y-3">
              <div className="rounded-lg border border-border p-3 text-[11px] text-muted-foreground">
                <p>
                  Token ID: <span className="font-mono text-foreground">{profile.tokenId}</span>
                </p>
                <p>
                  Raridade: <span className="text-foreground">{profile.tier}</span> · status{" "}
                  <span className="text-foreground">OFFCHAIN</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {onList ? (
                  <Button variant="outline" size="sm" onClick={() => onList(player.id)}>
                    Listar no mercado de transferências
                  </Button>
                ) : null}
                {onRelease ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      onRelease(player.id);
                      onOpenChange(false);
                    }}
                  >
                    Dispensar por moedas
                  </Button>
                ) : null}
              </div>
            </TabsContent>
          </Tabs>

          <Button variant="secondary" onClick={() => setComparing(true)}>
            Comparar com outro jogador da posição
          </Button>
        </DialogContent>
      </Dialog>

      <PlayerComparisonModal
        open={comparing}
        onOpenChange={setComparing}
        player={player}
        squad={squad}
        contracts={contracts}
        isStarter={isStarter}
        onSwap={
          onSwap
            ? (otherId) => {
                onSwap(otherId);
                onOpenChange(false);
              }
            : undefined
        }
      />
    </>
  );
}
