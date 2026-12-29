import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { listRecoverySaves, restoreRecoverySave, retrySave, useStorageStatus } from "@/lib/game/store";
import type { RecoveryCandidate } from "@/lib/game/persistence";

export function ClubRecoveryButton() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [candidates, setCandidates] = useState<RecoveryCandidate[]>([]);
  const [selected, setSelected] = useState<RecoveryCandidate | null>(null);

  const scan = async () => {
    setLoading(true);
    setSelected(null);
    try { setCandidates(await listRecoverySaves()); }
    catch { toast.error("Não foi possível procurar os backups. Nenhum dado foi substituído."); }
    finally { setLoading(false); }
  };
  const restore = async () => {
    if (!selected) return;
    setRestoring(true);
    try {
      const result = await restoreRecoverySave(selected);
      if ("error" in result) { toast.error(result.error); return; }
      toast.success(`Clube restaurado com ${result.players} atletas.`);
      setOpen(false);
    } catch { toast.error("A restauração não pôde ser concluída. Tente novamente."); }
    finally { setRestoring(false); }
  };

  return <>
    <Button type="button" variant="outline" className="h-auto min-h-10 max-w-full whitespace-normal text-left" onClick={() => { setOpen(true); void scan(); }}>
      Tentar Restaurar Dados Anteriores / Backup Residual
    </Button>
    <Dialog open={open} onOpenChange={(value) => { if (!restoring) setOpen(value); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Restaurar dados do clube</DialogTitle>
          <DialogDescription>Escolha o clube e confira o elenco e o saldo. O clube atual será preservado antes da substituição.</DialogDescription>
        </DialogHeader>
        {loading ? <p role="status">Procurando backups…</p> : !candidates.length ? <p>Nenhum backup recuperável foi encontrado neste navegador.</p> :
          <div className="grid max-h-80 gap-2 overflow-y-auto">
            {candidates.map((candidate) => <Button key={candidate.id} type="button" variant={selected?.id === candidate.id ? "secondary" : "outline"} aria-pressed={selected?.id === candidate.id} disabled={restoring} onClick={() => setSelected(candidate)} className="h-auto justify-start whitespace-normal px-3 py-3 text-left">
              <span className="min-w-0 break-words">
                <span className="block font-semibold">{candidate.save.club.name}</span>
                <span className="block text-xs">{candidate.save.club.squad.length} atletas · {candidate.save.club.coins.toLocaleString("pt-BR")} moedas</span>
                <span className="block text-xs text-muted-foreground">{candidate.source}{candidate.savedAt ? ` · ${new Date(candidate.savedAt).toLocaleString("pt-BR")}` : " · data desconhecida"}</span>
              </span>
            </Button>)}
          </div>}
        {selected ? <p className="text-sm">Restaurar <strong>{selected.save.club.name}</strong> com {selected.save.club.squad.length} atletas?</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={loading || restoring} onClick={() => void scan()}>Procurar novamente</Button>
          <Button type="button" disabled={!selected || restoring} onClick={() => void restore()}>{restoring ? "Restaurando…" : "Confirmar restauração"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}

/** Always available, even if the club cannot load or a settings dialog closes. */
export function ClubStorageNotice() {
  const status = useStorageStatus();
  if (!status.error) return null;
  return <aside role="alert" className="border-b border-destructive/40 bg-background px-4 py-4 text-foreground">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
      <p className="max-w-2xl text-sm text-destructive">{status.error}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={status.saving || status.loading} onClick={() => void retrySave()}>{status.saving || status.loading ? "Tentando…" : "Tentar salvar / carregar novamente"}</Button>
        <ClubRecoveryButton />
      </div>
    </div>
  </aside>;
}
