import { RoleBadge, RoleSelector } from "@/components/lineup/RoleSelector";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { POSTURE_OPTIONS, type MatchPlayer, type MatchPosture, type MatchTeam } from "@/utils/matchEngine";
import { bestReplacement } from "@/utils/coach";
import type { PlayerRoleId } from "@/utils/playerRoles";

interface Props {
  team: MatchTeam;
  onPosture: (posture: MatchPosture) => void;
  onSub: (outId: string, inId: string) => void;
  onRole?: (playerId: string, roleId: PlayerRoleId) => void;
  disabled?: boolean;
}

export function LiveTacticsPanel({ team, onPosture, onSub, onRole, disabled }: Props) {
  const benchFor = (p: MatchPlayer) => bestReplacement(team, p);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Táticas ao vivo — {team.name}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Postura tática</Label>
          <Tabs value={team.posture} onValueChange={(v) => onPosture(v as MatchPosture)}>
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1">
              {POSTURE_OPTIONS.map((p) => (
                <TabsTrigger key={p.value} value={p.value} className="text-xs whitespace-normal">
                  {p.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Titulares, funções e fôlego</Label>
            <span className="text-xs text-muted-foreground">Subs: {team.subsUsed}/5</span>
          </div>
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {team.starters.map((p) => {
              const sub = benchFor(p);
              return (
                <div key={p.id} className="flex items-start gap-2 rounded-md border border-border/60 p-2">
                  <span className="w-8 shrink-0 pt-0.5 text-[10px] font-semibold text-muted-foreground">{p.position ?? p.group}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 truncate text-xs text-foreground">
                      <span className="truncate">{p.name}</span>
                      <RoleBadge player={p} />
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(4, p.stamina)}%`,
                          backgroundColor:
                            p.stamina > 65
                              ? "var(--chart-2)"
                              : p.stamina > 40
                                ? "var(--chart-4)"
                                : "var(--destructive)",
                        }}
                      />
                    </div>
                    {onRole ? (
                      <div className="mt-2">
                        <RoleSelector player={p} onChange={(r) => onRole(p.id, r)} disabled={!!disabled} />
                      </div>
                    ) : null}
                  </div>
                  <span className="w-8 shrink-0 pt-0.5 text-right text-[10px] tabular-nums text-muted-foreground">
                    {Math.round(p.stamina)}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 px-2 text-[10px]"
                    disabled={disabled || !sub || team.subsUsed >= 5}
                    onClick={() => sub && onSub(p.id, sub.id)}
                    title={sub ? `Entra ${sub.name} (${sub.position})` : "Sem reserva da posição"}
                    aria-label={sub ? `Trocar ${p.name} por ${sub.name}` : "Sem reserva da posição"}
                  >
                    🔁
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
