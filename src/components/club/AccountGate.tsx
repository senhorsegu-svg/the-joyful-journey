import type { Session } from "@supabase/supabase-js";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

  if (session === null) return <SignIn />;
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

function SignIn() {
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const { data, error } = creating
      ? await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        })
      : await supabase.auth.signInWithPassword({ email, password });
    if (error) setMessage(error.message);
    else if (!data.session) setMessage("Enviamos um e-mail. Confirme a conta e depois entre.");
    setBusy(false);
  };

  return (
    <Screen>
      <h1 className="font-display text-2xl font-bold">
        {creating ? "Criar conta" : "Entrar no clube"}
      </h1>
      <p className="text-muted-foreground">
        O seu time fica salvo na conta e é o mesmo em qualquer aparelho.
      </p>
      <form onSubmit={submit} className="space-y-3">
        <Input
          type="email"
          required
          placeholder="E-mail"
          aria-label="E-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          type="password"
          required
          minLength={8}
          placeholder="Senha (mínimo 8 caracteres)"
          aria-label="Senha"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button className="w-full" disabled={busy}>
          {creating ? "Criar conta" : "Entrar"}
        </Button>
      </form>
      {message ? <p className="text-gold">{message}</p> : null}
      <button type="button" className="underline" onClick={() => setCreating(!creating)}>
        {creating ? "Já tenho conta" : "Criar uma conta"}
      </button>
    </Screen>
  );
}
