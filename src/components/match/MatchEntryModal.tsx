import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MATCH_MODES, X1_MATCH_STAKES, type MatchMode } from "@/config/matchModes";

interface Props {
  open: boolean;
  mode: MatchMode;
  cost: number;
  balance: number;
  stake?: number;
  onStake?: (stake: number) => void;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  onFreeMode: () => void;
}

/** Modal de inscrição: mostra custo, saldo antes/depois e consumo de contrato. */
export function MatchEntryModal({
  open,
  mode,
  cost,
  balance,
  stake,
  onStake,
  onOpenChange,
  onConfirm,
  onFreeMode,
}: Props) {
  const info = MATCH_MODES[mode];
  const enough = balance >= cost;
  const remaining = balance - cost;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {info.emoji} {info.label}
          </DialogTitle>
          <DialogDescription>{info.description}</DialogDescription>
        </DialogHeader>

        {mode === "x1" && onStake ? (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Valor da aposta</p>
            <div className="flex gap-2">
              {X1_MATCH_STAKES.map((value) => (
                <Button
                  key={value}
                  size="sm"
                  variant={stake === value ? "default" : "outline"}
                  onClick={() => onStake(value)}
                >
                  🪙 {value}
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="space-y-2 rounded-lg border border-border p-4 text-sm">
          <Row label={mode === "x1" ? "Valor apostado" : "Taxa de inscrição"} value={`🪙 ${cost}`} />
          <Row label="Saldo atual" value={`🪙 ${balance}`} />
          <Row
            label="Saldo restante"
            value={`🪙 ${Math.max(0, remaining)}`}
            danger={!enough}
          />
          {mode === "x1" ? <Row label="Pote total" value={`🪙 ${cost * 2}`} /> : null}
        </div>

        {info.consumesContract ? (
          <Badge variant="outline" className="w-fit text-xs">
            Consome 1 partida do contrato dos titulares e reservas usados
          </Badge>
        ) : null}

        {!enough ? (
          <p className="text-xs text-destructive">
            Saldo insuficiente. Venda jogadores para recarregar ou jogue o Treino Livre (grátis).
          </p>
        ) : null}

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="ghost" size="sm" onClick={onFreeMode}>
            Jogar treino livre
          </Button>
          <Button onClick={onConfirm} disabled={!enough}>
            Confirmar e entrar em campo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={danger ? "font-semibold text-destructive" : "font-semibold text-foreground"}>
        {value}
      </span>
    </div>
  );
}
