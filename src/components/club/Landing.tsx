import { useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";

/** Fontes embutidas no jogo (licença OFL). */
const FONTS = [
  ["Orbitron", 700, "orbitron-latin-700"],
  ["Orbitron", 900, "orbitron-latin-900"],
  ["Rajdhani", 500, "rajdhani-latin-500"],
  ["Rajdhani", 700, "rajdhani-latin-700"],
]
  .map(
    ([family, weight, file]) =>
      `@font-face{font-family:${family};font-weight:${weight};font-display:swap;src:url(/landing/${file}.woff2) format("woff2")}`,
  )
  .join("");
const display = { fontFamily: "Orbitron, sans-serif" };

/** Traduz os erros mais comuns do serviço de contas. */
function explain(message: string) {
  if (/invalid login/i.test(message)) return "E-mail ou senha incorretos.";
  if (/not confirmed/i.test(message)) return "Confirme o seu e-mail antes de entrar.";
  if (/already registered/i.test(message)) return "Este e-mail já tem conta. Use “Entrar”.";
  if (/failed to fetch/i.test(message)) return "Sem conexão. Tente novamente.";
  return message;
}

export function Landing() {
  const [mode, setMode] = useState<"" | "criar" | "entrar">("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const creating = mode === "criar";

  const open = (next: "criar" | "entrar") => {
    setMessage("");
    setMode(next);
  };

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
    if (error) setMessage(explain(error.message));
    else if (!data.session) setMessage("Enviamos um e-mail. Confirme a conta e depois entre.");
    setBusy(false);
  };

  const solid =
    "rounded-md bg-gradient-to-b from-[#a35bff] to-[#7429e8] px-8 py-4 text-sm font-bold uppercase tracking-wide text-[#f5f7ff] shadow-[0_0_30px_rgba(147,63,255,0.5)] transition hover:brightness-110 disabled:opacity-60 md:text-base";
  const ghost =
    "rounded-md border border-[#9d4dff]/45 bg-[#070b1f]/80 px-8 py-4 text-sm font-bold uppercase tracking-wide text-[#c7a2ff] transition hover:border-[#9d4dff] md:text-base";
  const field =
    "w-full rounded-md border border-[#9d4dff]/35 bg-[#05081a]/80 px-4 py-3 text-base text-[#f0f4ff] outline-none placeholder:text-[#f0f4ff]/40 focus:border-[#9d4dff]";
  const card = "rounded-lg border border-[#9d4dff]/20 bg-[#070b1f]/85";
  const link = "text-sm font-semibold text-[#f0f4ff]/65 transition hover:text-[#f0f4ff]";

  return (
    <div
      className="min-h-screen scroll-smooth bg-[#060a1c] text-[#f0f4ff]"
      style={{ fontFamily: "Rajdhani, sans-serif" }}
    >
      <style>{FONTS}</style>
      <header className="sticky top-0 z-20 border-b border-[#9d4dff]/15 bg-[#05081a]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1370px] items-center justify-between gap-3 px-4 py-2">
          <p
            className="flex items-center gap-2 text-sm font-black tracking-wider sm:text-xl"
            style={display}
          >
            <span
              aria-hidden
              className="hidden h-8 w-8 place-items-center rounded border border-[#9d4dff]/50 bg-[#9d4dff]/15 text-[#c7a2ff] sm:grid"
            >
              ⚽
            </span>
            <span>
              JOYFUL<span className="text-[#9d4dff]">JOURNEY</span>
            </span>
          </p>
          <nav className="hidden gap-8 md:flex">
            <a href="#como-funciona" className={link}>
              Como funciona
            </a>
            <a href="#modos" className={link}>
              Modos de jogo
            </a>
          </nav>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => open("entrar")} className={link}>
              Iniciar sessão
            </button>
            <button
              type="button"
              onClick={() => open("criar")}
              className={`${solid} hidden !px-5 !py-2 !text-sm sm:block`}
              style={display}
            >
              Jogar agora
            </button>
          </div>
        </div>
      </header>

      <main
        className="flex min-h-[calc(100svh-3.5rem)] flex-col items-center justify-center bg-cover bg-center px-4 py-10 text-center"
        style={{
          backgroundImage:
            "linear-gradient(to bottom, rgba(6,10,28,0.25), rgba(6,10,28,0.15) 70%, #060a1c), url(/landing/estadio.jpg)",
        }}
      >
        <p className="flex items-center gap-2 rounded-full border border-[#9d4dff]/45 bg-[#1a0f45]/80 px-4 py-1 text-xs font-bold uppercase tracking-[0.15em] text-[#d3b8ff]">
          <span aria-hidden className="h-2 w-2 rounded-full bg-[#9d4dff]" />
          Manager de futebol online
        </p>
        <h1
          className="mt-8 text-4xl font-black uppercase leading-[1.1] sm:text-6xl lg:text-7xl"
          style={display}
        >
          Crie seu clube.
          <span className="block text-[#9d4dff] [text-shadow:0_0_34px_rgba(157,77,255,0.75)]">
            Domine o jogo.
          </span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg font-medium text-[#f0f4ff]/70 md:text-xl">
          Escale o time, leia o adversário e mude a partida do banco. Jogos simulados ao vivo em 3D.
        </p>

        {mode ? (
          <form
            onSubmit={submit}
            className="mt-8 w-full max-w-sm space-y-3 rounded-lg border border-[#9d4dff]/35 bg-[#070b1f]/90 p-6 backdrop-blur"
          >
            <h2 className="text-lg font-bold uppercase" style={display}>
              {creating ? "Criar meu clube" : "Entrar no clube"}
            </h2>
            <input
              type="email"
              required
              autoFocus
              autoComplete="email"
              placeholder="E-mail"
              aria-label="E-mail"
              className={field}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="password"
              required
              minLength={8}
              autoComplete={creating ? "new-password" : "current-password"}
              placeholder="Senha (mínimo 8 caracteres)"
              aria-label="Senha"
              className={field}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="submit" disabled={busy} className={`${solid} w-full`} style={display}>
              {creating ? "Criar conta" : "Entrar"}
            </button>
            {message ? (
              <p role="status" className="text-[#ffc86b]">
                {message}
              </p>
            ) : null}
            <button
              type="button"
              className="text-sm underline"
              onClick={() => open(creating ? "entrar" : "criar")}
            >
              {creating ? "Já tenho conta" : "Ainda não tenho conta"}
            </button>
          </form>
        ) : (
          <div className="mt-8 flex w-full flex-col justify-center gap-4 sm:flex-row">
            <button type="button" className={solid} style={display} onClick={() => open("criar")}>
              ▷ Criar meu clube
            </button>
            <button type="button" className={ghost} style={display} onClick={() => open("entrar")}>
              Já tenho conta ›
            </button>
          </div>
        )}

        <dl className="mt-12 grid w-full max-w-3xl grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["11 vs 11", "Partida ao vivo"],
            ["3D", "Estádio e atletas"],
            ["19", "Jogadores iniciais"],
            ["3", "Jovens por pacote"],
          ].map(([value, label]) => (
            <div key={label} className={`${card} py-4`}>
              <dd className="text-2xl font-bold text-[#9d4dff]" style={display}>
                {value}
              </dd>
              <dt className="text-xs font-bold uppercase tracking-wider text-[#f0f4ff]/55">
                {label}
              </dt>
            </div>
          ))}
        </dl>
      </main>

      {[
        {
          id: "como-funciona",
          title: "Como funciona",
          items: [
            ["1. Crie sua conta", "Seu elenco é sorteado uma única vez e fica salvo nela."],
            ["2. Monte a tática", "Escolha formação, funções e instruções da equipe."],
            ["3. Comande do banco", "Leia a partida, substitua e mude o plano ao vivo."],
          ],
        },
        {
          id: "modos",
          title: "Modos de jogo",
          items: [
            ["Treino livre", "Teste táticas sem gastar moedas."],
            ["Partida oficial", "Vença para ganhar moedas e liberar treinos da base."],
            ["Modo X1", "Duelo valendo moedas virtuais do jogo."],
          ],
        },
      ].map((section) => (
        <section
          key={section.id}
          id={section.id}
          className="mx-auto max-w-5xl scroll-mt-16 px-4 py-14"
        >
          <h2 className="text-center text-2xl font-black uppercase" style={display}>
            {section.title}
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {section.items.map(([title, text]) => (
              <article key={title} className={`${card} p-5`}>
                <h3 className="text-lg font-bold text-[#c7a2ff]">{title}</h3>
                <p className="mt-1 text-[#f0f4ff]/65">{text}</p>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
