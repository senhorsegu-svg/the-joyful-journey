import { traitOf } from "@/utils/traits";
import { potentialLabel, salePrice } from "@/lib/game/youth";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";

import { GameNav } from "@/components/game/GameNav";
import { TIER_STYLE } from "@/components/game/PlayerCard";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { sellPlayer, useGame } from "@/lib/game/store";

export const Route = createFileRoute("/jogador/$id")({
  head: () => ({
    meta: [
      { title: "Ficha do Atleta — Football NFT" },
      {
        name: "description",
        content:
          "Atributos detalhados, raridade, desgaste e valor de mercado do atleta tokenizado.",
      },
      { property: "og:title", content: "Ficha do Atleta — Football NFT" },
      {
        property: "og:description",
        content: "Veja atributos, forma física e valor do atleta na sua coleção.",
      },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlayerPage,
});

const ATTR_LABELS: Record<string, string> = {
  pace: "Velocidade",
  finishing: "Finalização",
  passing: "Passe",
  defending: "Marcação",
  physical: "Físico",
};

function PlayerPage() {
  const { id } = Route.useParams();
  const [save] = useGame();
  const navigate = useNavigate();

  if (!save) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando ficha…</p>
      </main>
    );
  }

  const player = save.club.squad.find((p) => p.id === id);

  if (!player) {
    return (
      <main className="min-h-screen bg-background px-4 py-8 md:px-8">
        <div className="mx-auto max-w-3xl">
          <GameNav />
          <h1 className="text-2xl font-bold text-foreground">Atleta não encontrado</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Esse token não pertence mais ao seu clube.
          </p>
          <Button asChild className="mt-4">
            <Link to="/elenco">Voltar à vitrine</Link>
          </Button>
        </div>
      </main>
    );
  }

  const fee = salePrice(player);

  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-3xl">
        <GameNav />

        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
              {player.position} · token #{player.id.slice(0, 8)}
            </p>
            <h1 className="text-3xl font-bold text-foreground md:text-4xl">{player.name}</h1>
            <div className="mt-2 flex items-center gap-2">
              <Badge className={TIER_STYLE[player.tier]}>{player.tier}</Badge>
              <span className="text-sm text-muted-foreground">{player.age} anos</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Overall</p>
            <p className="text-4xl font-bold text-foreground">{player.overall}</p>
          </div>
        </header>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Atributos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {Object.entries(player.attributes).map(([key, value]) => (
                <div key={key}>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{ATTR_LABELS[key] ?? key}</span>
                    <span className="font-medium text-foreground">{value}</span>
                  </div>
                  <Progress value={value} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Condição e mercado</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Forma física</span>
                  <span className="font-medium text-foreground">{player.stamina}%</span>
                </div>
                <Progress value={player.stamina} />
              </div>
              <div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Desgaste</span>
                  <span className="font-medium text-foreground">{player.wear}%</span>
                </div>
                <Progress value={player.wear} />
              </div>
              <p className="text-sm text-muted-foreground">
                Salário semanal: {player.salary.toLocaleString("pt-BR")} moedas
              </p>
              <p className="text-sm text-muted-foreground">
                Característica: {traitOf(player.position, player.id).label} · Venda: {salePrice(player).toLocaleString("pt-BR")} moedas · Potencial {potentialLabel(player)}
              </p>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="w-full">
                    Vender por {fee.toLocaleString("pt-BR")} moedas
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Vender {player.name}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Você recebe {fee.toLocaleString("pt-BR")} moedas. A venda não
                      pode ser desfeita.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Manter atleta</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        sellPlayer(player.id);
                        void navigate({ to: "/elenco" });
                      }}
                    >
                      Vender atleta
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
