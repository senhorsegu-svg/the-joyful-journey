import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { QRCodeCanvas } from "qrcode.react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/bingo/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generateBingoMatrix } from "@/lib/bingo/cards";
import { buildPixPayload } from "@/lib/bingo/pix";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/vender")({
  head: () => ({
    meta: [
      { title: "Vender cartelas — Bingo da Família" },
      {
        name: "description",
        content: "Registre vendas de cartelas, receba em dinheiro ou PIX e emita as cartelas do bingo.",
      },
      { property: "og:title", content: "Vender cartelas — Bingo da Família" },
      { property: "og:description", content: "Registro de vendas e emissão de cartelas do bingo beneficente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VenderPage,
});

type Method = "DINHEIRO" | "PIX";
type IssuedCard = { token_uuid: string; card_number: number };

const brl = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function VenderPage() {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [method, setMethod] = useState<Method | null>(null);
  const [saleId, setSaleId] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedCard[] | null>(null);

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("settings").select("*").limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const price = Number(settings?.ticket_price ?? 10);
  const total = price * quantity;

  const pixPayload = useMemo(() => {
    if (!settings?.pix_key) return null;
    return buildPixPayload({
      pixKey: settings.pix_key,
      receiverName: settings.pix_receiver_name ?? "Bingo da Familia",
      amount: total,
      reference: `BINGO${quantity}`,
    });
  }, [settings?.pix_key, settings?.pix_receiver_name, total, quantity]);

  /** Etapa 1: cria a venda como PENDENTE (nenhuma cartela é criada aqui). */
  const startSale = useMutation({
    mutationFn: async (chosen: Method) => {
      const { data, error } = await supabase
        .from("sales")
        .insert({
          participant_name: name.trim(),
          total_amount: total,
          payment_method: chosen,
          status: "PENDENTE",
        })
        .select("id")
        .single();
      if (error) throw error;

      const { error: payError } = await supabase.from("payments").insert({
        sale_id: data.id,
        amount: total,
        method: chosen,
        status: "PENDENTE",
        confirmation_type: "MANUAL",
      });
      if (payError) throw payError;

      return data.id;
    },
    onSuccess: (id, chosen) => {
      setSaleId(id);
      setMethod(chosen);
    },
    onError: (error: Error) => toast.error(`Não foi possível iniciar a venda: ${error.message}`),
  });

  /** Etapa 2: só após a confirmação do admin a venda vira PAGO e as cartelas são emitidas. */
  const confirmPayment = useMutation({
    mutationFn: async () => {
      if (!saleId || !method) throw new Error("Venda não iniciada");

      const { error: payError } = await supabase
        .from("payments")
        .update({ status: "CONFIRMADO", confirmed_at: new Date().toISOString() })
        .eq("sale_id", saleId);
      if (payError) throw payError;

      const { error: saleError } = await supabase
        .from("sales")
        .update({ status: "PAGO" })
        .eq("id", saleId);
      if (saleError) throw saleError;

      const rows = Array.from({ length: quantity }, () => ({
        sale_id: saleId,
        participant_name: name.trim(),
        numbers_matrix: generateBingoMatrix(),
        status: "ATIVA" as const,
      }));

      const { data, error } = await supabase
        .from("cards")
        .insert(rows)
        .select("token_uuid, card_number");
      if (error) throw error;

      await supabase.from("audit_logs").insert({
        action: "VENDA_CONFIRMADA",
        details: { sale_id: saleId, method, quantity, total },
      });

      return (data ?? []) as IssuedCard[];
    },
    onSuccess: (cards) => {
      setIssued(cards);
      toast.success(`${cards.length} cartela(s) emitida(s)!`);
    },
    onError: (error: Error) => toast.error(`Falha ao confirmar: ${error.message}`),
  });

  function reset() {
    setName("");
    setQuantity(1);
    setMethod(null);
    setSaleId(null);
    setIssued(null);
  }

  const origin = typeof window === "undefined" ? "" : window.location.origin;

  if (issued) {
    const links = issued
      .map((c) => `Cartela ${c.card_number}: ${origin}/cartela/${c.token_uuid}`)
      .join("\n");
    const message = encodeURIComponent(
      `🎉 ${name.trim()}, sua compra no ${settings?.event_name ?? "Bingo da Família"} está confirmada!\n` +
        `${issued.length} cartela(s) · ${brl(total)}\n\n${links}\n\n` +
        `Ação beneficente em prol do tratamento de câncer da avó da família. 💛`,
    );

    return (
      <AppShell title="Venda concluída" subtitle={`${name.trim()} · ${brl(total)}`}>
        <div className="space-y-4">
          <Card className="border-primary/40 bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">✅ Pagamento confirmado ({method})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {issued.length} cartela(s) emitida(s) para {name.trim()}.
              </p>
              <Button asChild className="w-full" size="lg">
                <a href={`https://wa.me/?text=${message}`} target="_blank" rel="noreferrer">
                  📲 Compartilhar no WhatsApp
                </a>
              </Button>
            </CardContent>
          </Card>

          {issued.map((card) => (
            <Card key={card.token_uuid}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">🎟️ Cartela nº {card.card_number}</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center gap-4">
                <div className="rounded-xl bg-white p-2">
                  <QRCodeCanvas value={`${origin}/cartela/${card.token_uuid}`} size={104} />
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link to="/cartela/$token" params={{ token: card.token_uuid }}>
                    Abrir cartela
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}

          <Button variant="secondary" className="w-full" size="lg" onClick={reset}>
            Nova venda
          </Button>
        </div>
      </AppShell>
    );
  }

  if (saleId && method) {
    return (
      <AppShell title={method === "PIX" ? "Pagamento PIX" : "Pagamento em dinheiro"} subtitle={name.trim()}>
        <div className="space-y-4">
          <Card className="border-primary/40 bg-primary/5">
            <CardHeader className="pb-1">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {method === "PIX" ? "Aguardando pagamento" : "Valor a receber"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-center text-5xl font-black tabular-nums text-primary">{brl(total)}</p>
              <p className="mt-1 text-center text-sm text-muted-foreground">
                {quantity} cartela(s) × {brl(price)}
              </p>
            </CardContent>
          </Card>

          {method === "PIX" && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">📱 PIX Copia e Cola</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {pixPayload ? (
                  <>
                    <div className="flex justify-center rounded-xl bg-white p-3">
                      <QRCodeCanvas value={pixPayload} size={196} />
                    </div>
                    <p className="break-all rounded-lg bg-muted p-2 text-[11px] text-muted-foreground">
                      {pixPayload}
                    </p>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={async () => {
                        await navigator.clipboard.writeText(pixPayload);
                        toast.success("Código PIX copiado!");
                      }}
                    >
                      Copiar código PIX
                    </Button>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Cadastre a chave PIX nas configurações do evento para gerar o QR Code.
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Recebedor: {settings?.pix_receiver_name ?? "—"} · Chave: {settings?.pix_key ?? "—"}
                </p>
              </CardContent>
            </Card>
          )}

          <Button
            className="h-16 w-full text-base"
            size="lg"
            disabled={confirmPayment.isPending}
            onClick={() => confirmPayment.mutate()}
          >
            {confirmPayment.isPending
              ? "Emitindo cartelas…"
              : method === "PIX"
                ? "✅ CONFIRMAR PIX RECEBIDO"
                : "✅ RECEBI O DINHEIRO"}
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            A venda fica <strong>PENDENTE</strong> e nenhuma cartela é criada até esta confirmação.
          </p>

          <Button variant="ghost" className="w-full" onClick={reset}>
            Cancelar e voltar
          </Button>
        </div>
      </AppShell>
    );
  }

  const canSell = name.trim().length >= 2 && quantity > 0;

  return (
    <AppShell title="Vender" subtitle={settings?.event_name ?? "Cartelas do bingo"}>
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">🎟️ Nova venda</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="participant">Nome do participante</Label>
              <Input
                id="participant"
                className="h-14 text-lg"
                autoComplete="off"
                inputMode="text"
                placeholder="Ex.: Maria da Silva"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Quantidade de cartelas</Label>
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-16 w-16 text-3xl"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  −
                </Button>
                <span className="flex-1 text-center text-4xl font-black tabular-nums">{quantity}</span>
                <Button
                  type="button"
                  variant="outline"
                  className="h-16 w-16 text-3xl"
                  onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                >
                  +
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{brl(price)} por cartela</p>
            </div>

            <div className="rounded-2xl bg-primary/10 p-4 text-center">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Total</p>
              <p className="text-5xl font-black tabular-nums text-primary">{brl(total)}</p>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-3">
          <Button
            className="h-20 text-lg"
            size="lg"
            disabled={!canSell || startSale.isPending}
            onClick={() => startSale.mutate("DINHEIRO")}
          >
            💵 DINHEIRO
          </Button>
          <Button
            className="h-20 text-lg"
            size="lg"
            variant="secondary"
            disabled={!canSell || startSale.isPending}
            onClick={() => startSale.mutate("PIX")}
          >
            📱 PIX
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
