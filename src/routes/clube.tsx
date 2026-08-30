import { createFileRoute } from "@tanstack/react-router";

import { ClubSettingsForm } from "@/components/club/ClubSettingsForm";
import { GameNav } from "@/components/game/GameNav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getIdentity } from "@/lib/game/identity";
import { useGame } from "@/lib/game/store";

export const Route = createFileRoute("/clube")({
  head: () => ({
    meta: [
      { title: "Identidade do clube — nome, escudo e cores" },
      {
        name: "description",
        content:
          "Personalize seu clube fictício: nome, sigla de 3 letras, escudo enviado ou vetorial e paleta de cores.",
      },
      { property: "og:title", content: "Identidade do clube — nome, escudo e cores" },
      {
        property: "og:description",
        content: "Edite nome, sigla, escudo e cores do clube com prévia ao vivo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ClubProfileView,
});

function ClubProfileView() {
  const [save] = useGame();

  return (
    <main className="min-h-screen bg-background">
      <GameNav />
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-8">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold text-foreground">Identidade do clube</h1>
          <p className="text-sm text-muted-foreground">
            As mudanças valem imediatamente na navegação, placares ao vivo e cards de atletas.
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Personalização</CardTitle>
          </CardHeader>
          <CardContent>
            {save ? (
              <ClubSettingsForm identity={getIdentity(save.club)} />
            ) : (
              <p className="text-sm text-muted-foreground">Carregando clube…</p>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
