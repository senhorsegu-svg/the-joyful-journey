import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { playerOverall, shirtNumber } from "@/utils/clubTactics";
import type { MatchPlayer } from "@/utils/matchEngine";
import { getRole } from "@/utils/playerRoles";
import { buildProfile, positionLabel, type ContractMap } from "@/utils/playerProfile";

type SortKey = "ovr" | "pos" | "idade" | "contrato";

interface Props {
  squad: MatchPlayer[];
  starterIds: string[];
  contracts: ContractMap;
  onProfile: (id: string) => void;
  onCompare: (id: string) => void;
  onRenew: (id: string, games: number) => void;
}

const GROUP_ORDER: Record<MatchPlayer["group"], number> = { GK: 0, DEF: 1, MID: 2, ATK: 3 };

/** Tabela "Elenco Completo" com ordenação e ações rápidas. */
export function SquadTable({ squad, starterIds, contracts, onProfile, onCompare, onRenew }: Props) {
  const [sort, setSort] = useState<SortKey>("ovr");
  const starters = useMemo(() => new Set(starterIds), [starterIds]);

  const rows = useMemo(() => {
    const list = squad.map((p) => ({ p, profile: buildProfile(p), contract: contracts[p.id] }));
    return list.sort((a, b) => {
      if (sort === "ovr") return b.profile.overall - a.profile.overall;
      if (sort === "idade") return a.profile.age - b.profile.age;
      if (sort === "contrato") return (a.contract?.gamesLeft ?? 0) - (b.contract?.gamesLeft ?? 0);
      return GROUP_ORDER[a.p.group] - GROUP_ORDER[b.p.group];
    });
  }, [squad, contracts, sort]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["ovr", "OVR"],
            ["pos", "Posição"],
            ["idade", "Idade"],
            ["contrato", "Contrato"],
          ] as [SortKey, string][]
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={sort === key ? "default" : "outline"}
            className="h-7 text-[11px]"
            onClick={() => setSort(key)}
          >
            Ordenar: {label}
          </Button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-[11px]">Tit.</TableHead>
              <TableHead className="text-[11px]">Pos</TableHead>
              <TableHead className="text-[11px]">Nome</TableHead>
              <TableHead className="text-[11px]">Idade</TableHead>
              <TableHead className="text-[11px]">OVR</TableHead>
              <TableHead className="text-[11px]">Função</TableHead>
              <TableHead className="text-[11px]">Contrato</TableHead>
              <TableHead className="text-right text-[11px]">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ p, profile, contract }) => (
              <TableRow key={p.id}>
                <TableCell>
                  <Badge variant={starters.has(p.id) ? "default" : "outline"} className="text-[10px]">
                    {starters.has(p.id) ? "TIT" : "RES"}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{p.position ?? positionLabel(p.group)}</TableCell>
                <TableCell className="whitespace-nowrap text-xs font-medium text-foreground">
                  #{shirtNumber(squad, p.id)} {p.name}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">{profile.age}</TableCell>
                <TableCell className="text-xs font-semibold text-foreground">{playerOverall(p)}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{getRole(p.group, p.role).abbr}</TableCell>
                <TableCell className="text-xs">
                  <span
                    className={
                      (contract?.gamesLeft ?? 0) <= 5 ? "font-semibold text-destructive" : "text-muted-foreground"
                    }
                  >
                    {contract?.gamesLeft ?? 0} / {contract?.gamesTotal ?? 0}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => onProfile(p.id)}>
                      Perfil
                    </Button>
                    <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => onCompare(p.id)}>
                      Comparar
                    </Button>
                    <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={() => onRenew(p.id, 10)}>
                      Renovar
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
