import { useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";

import { ClubBadge } from "@/components/club/ClubBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ACCEPTED_CREST_TYPES,
  CREST_PRESETS,
  MAX_CREST_BYTES,
  MAX_NAME_LENGTH,
  autoTag,
  validateIdentity,
  type ClubIdentity,
} from "@/lib/game/identity";
import { getStorageError, restoreResidualSave, updateClubIdentity } from "@/lib/game/store";

interface Props {
  identity: ClubIdentity;
  onSaved?: () => void;
}

export function ClubSettingsForm({ identity, onSaved }: Props) {
  const [draft, setDraft] = useState<ClubIdentity>(identity);
  const [dragging, setDragging] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const patch = (p: Partial<ClubIdentity>) => setDraft((d) => ({ ...d, ...p }));

  const readFile = (file: File | undefined | null) => {
    if (!file) return;
    if (!ACCEPTED_CREST_TYPES.includes(file.type)) {
      toast.error("Formato inválido. Use PNG, JPG, SVG ou WebP.");
      return;
    }
    if (file.size > MAX_CREST_BYTES) {
      toast.error("Arquivo acima de 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      if (file.type === "image/svg+xml") {
        patch({ crestImage: dataUrl });
        return;
      }
      // Reduz para 128px e recomprime: evita estourar o armazenamento local
      const img = new Image();
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          patch({ crestImage: dataUrl });
          return;
        }
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const webp = canvas.toDataURL("image/webp", 0.8);
        patch({ crestImage: webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.8) });
      };
      img.onerror = () => patch({ crestImage: dataUrl });
      img.src = dataUrl;
    };
    reader.onerror = () => toast.error("Não foi possível ler o arquivo.");
    reader.readAsDataURL(file);
  };


  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    readFile(e.dataTransfer.files?.[0]);
  };

  const save = () => {
    const next: ClubIdentity = {
      ...draft,
      name: draft.name.trim(),
      shortTag: draft.shortTag.trim().toUpperCase(),
    };
    const error = validateIdentity(next);
    if (error) {
      toast.error(error);
      return;
    }
    updateClubIdentity(next);
    setStorageError(getStorageError());
    toast.success("Identidade do clube atualizada!");
    onSaved?.();
  };

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_260px]">
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
          <div className="space-y-2">
            <Label htmlFor="club-name">Nome do clube</Label>
            <Input
              id="club-name"
              value={draft.name}
              maxLength={MAX_NAME_LENGTH}
              placeholder="Trovão Azul FC"
              onChange={(e) => patch({ name: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              {draft.name.trim().length}/{MAX_NAME_LENGTH} caracteres
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="club-tag">Sigla (3 letras)</Label>
            <Input
              id="club-tag"
              value={draft.shortTag}
              maxLength={3}
              placeholder="TRV"
              onChange={(e) => patch({ shortTag: e.target.value.toUpperCase().replace(/[^A-Z]/g, "") })}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto p-0 text-xs"
              onClick={() => patch({ shortTag: autoTag(draft.name) })}
            >
              Gerar do nome
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Escudo personalizado</Label>
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => e.key === "Enter" && fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`flex cursor-pointer items-center gap-4 rounded-lg border border-dashed p-4 text-sm transition-colors ${
              dragging ? "border-primary bg-accent" : "border-border hover:bg-accent/50"
            }`}
          >
            <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-md border border-border">
              <ClubBadge identity={draft} size={56} className="aspect-square" />
            </div>
            <div>
              <p className="font-medium text-foreground">Arraste uma imagem ou clique para enviar</p>
              <p className="text-xs text-muted-foreground">PNG, JPG, SVG ou WebP · até 2 MB · recorte quadrado</p>
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED_CREST_TYPES.join(",")}
            className="hidden"
            onChange={(e) => readFile(e.target.files?.[0])}
          />
          {draft.crestImage ? (
            <Button variant="outline" size="sm" onClick={() => patch({ crestImage: null })}>
              Remover imagem e usar escudo vetorial
            </Button>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label>Galeria de escudos</Label>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {CREST_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                title={preset.label}
                aria-label={preset.label}
                aria-pressed={!draft.crestImage && draft.crestPreset === preset.id}
                onClick={() => patch({ crestPreset: preset.id, crestImage: null })}
                className={`grid aspect-square place-items-center rounded-md border p-1 transition-colors ${
                  !draft.crestImage && draft.crestPreset === preset.id
                    ? "border-primary bg-accent"
                    : "border-border hover:bg-accent/50"
                }`}
              >
                <ClubBadge
                  identity={{ ...draft, crestPreset: preset.id, crestImage: null }}
                  size={36}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <ColorField
            id="primary"
            label="Cor primária"
            value={draft.primary}
            onChange={(primary) => patch({ primary })}
          />
          <ColorField
            id="secondary"
            label="Cor secundária"
            value={draft.secondary}
            onChange={(secondary) => patch({ secondary })}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={save}>Salvar alterações</Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const result = restoreResidualSave();
              if ("error" in result) {
                toast.error(result.error);
                return;
              }
              toast.success(`Dados anteriores restaurados (${result.players} atletas).`);
            }}
          >
            Tentar restaurar dados anteriores / backup residual
          </Button>
        </div>
        {storageError ? (
          <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
            {storageError} Nada foi apagado: seu clube continua carregado nesta sessão.
          </p>
        ) : null}
      </div>

      <Card className="h-fit overflow-hidden">
        <CardHeader>
          <CardTitle className="text-sm">Prévia do clube</CardTitle>
        </CardHeader>
        <CardContent>
          <div
            className="space-y-3 rounded-lg p-4 text-center"
            style={{ background: `linear-gradient(140deg, ${draft.primary}, ${draft.secondary})` }}
          >
            <ClubBadge identity={draft} size={72} className="mx-auto rounded-md bg-background/20 p-1" />
            <p className="truncate text-base font-bold text-white drop-shadow">{draft.name || "Sem nome"}</p>
            <p className="text-xs font-semibold tracking-widest text-white/80">{draft.shortTag || "---"}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ColorField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-14 cursor-pointer p-1"
        />
        <Input
          value={value.toUpperCase()}
          onChange={(e) => onChange(e.target.value)}
          className="font-mono uppercase"
        />
      </div>
    </div>
  );
}
