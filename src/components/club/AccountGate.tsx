import type { Session } from "@supabase/supabase-js";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Landing } from "@/components/club/Landing";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { openAccountClub, syncAccountClub } from "@/lib/game/cloud";

/** Só libera o jogo depois do login e do carregamento do clube da conta. */
export function AccountGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [ready, setReady] = useState("");
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  const userId = session?.user.id;

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return setReady("");
    setFailure("");
    openAccountClub(userId)
      .then(() => setReady(userId))
      .catch((e: Error) => setFailure(e.message));
  }, [userId, attempt]);

  useEffect(() => {
    if (!userId || ready !== userId) return;
    let busy = false;
    const sync = async () => {
      if (busy) return;
      busy = true;
      try {
        if ((await syncAccountClub(userId)) === "recarregado")
          toast.info("Carregamos o progresso mais recente, salvo em outro aparelho.");
        toast.dismiss("sync");
      } catch {
        toast.error("Sem conexão: o progresso ainda não foi salvo na conta.", {
          id: "sync",
          duration: Infinity,
        });
      } finally {
        busy = false;
      }
    };
    const timer = window.setInterval(sync, 3000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [userId, ready]);

  if (session === null) return <Landing />;
  if (failure)
    return (
      <Screen>
        <p>Não foi possível carregar o seu clube. Ele não foi alterado.</p>
        <p className="text-xs text-muted-foreground">{failure}</p>
        <Button onClick={() => setAttempt((n) => n + 1)}>Tentar novamente</Button>
        <Button variant="ghost" onClick={() => supabase.auth.signOut()}>
          Sair
        </Button>
      </Screen>
    );
  if (!userId || ready !== userId)
    return (
      <Screen>
        <p>Carregando o seu clube…</p>
      </Screen>
    );
  return (
    <>
      {children}
      <div className="bg-background px-4 pb-24 text-center text-xs text-muted-foreground lg:pb-4">
        {session.user.email} ·{" "}
        <button
          type="button"
          className="underline"
          onClick={async () => {
            await syncAccountClub(userId).catch(() => undefined);
            await supabase.auth.signOut();
          }}
        >
          Sair da conta
        </button>
      </div>
    </>
  );
}

function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 text-foreground">
      <div className="w-full max-w-sm space-y-3 rounded-lg border border-border bg-card p-6 text-center text-sm">
        {children}
      </div>
    </main>
  );
}
