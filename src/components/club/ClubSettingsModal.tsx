import { useState, type ReactNode } from "react";

import { ClubSettingsForm } from "@/components/club/ClubSettingsForm";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ClubIdentity } from "@/lib/game/identity";

export function ClubSettingsModal({ identity, trigger }: { identity: ClubIdentity; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Identidade do clube</DialogTitle>
          <DialogDescription>
            Nome, sigla, escudo e cores — aplicados na navegação, placares e cards de atletas.
          </DialogDescription>
        </DialogHeader>
        <ClubSettingsForm identity={identity} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
