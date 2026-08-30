-- ============================================================
-- FOOTBALL NFT — ETAPA 1: MODELAGEM DE DADOS (PostgreSQL)
-- Schema relacional de referência. Aplicar via migração quando
-- o backend (Lovable Cloud) for ativado.
-- ============================================================

-- ---------- ENUMS ----------
CREATE TYPE public.player_position AS ENUM ('GK', 'DEF', 'MID', 'ATK');
CREATE TYPE public.player_level    AS ENUM ('BRONZE', 'PRATA', 'OURO');
CREATE TYPE public.player_rarity   AS ENUM ('COMUM', 'RARO', 'EPICO', 'LENDARIO');
CREATE TYPE public.nft_status      AS ENUM ('OFFCHAIN', 'PENDING_MINT', 'MINTED', 'BURNED');
CREATE TYPE public.formation       AS ENUM ('4-4-2', '4-3-3', '5-3-2', '3-5-2', '5-4-1');
CREATE TYPE public.x1_status       AS ENUM ('MATCHMAKING', 'ESCROW_LOCKED', 'IN_PROGRESS', 'SETTLED', 'REFUNDED', 'CANCELLED');
CREATE TYPE public.payment_status  AS ENUM ('PENDING', 'ESCROWED', 'PAID_OUT', 'REFUNDED', 'FAILED');

-- ---------- CLUB ----------
CREATE TABLE public.clubs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_address   TEXT,                                  -- null enquanto offchain
  name             TEXT NOT NULL,
  coin_balance     BIGINT NOT NULL DEFAULT 0 CHECK (coin_balance >= 0),
  stadium_level    SMALLINT NOT NULL DEFAULT 1 CHECK (stadium_level BETWEEN 1 AND 10),
  academy_level    SMALLINT NOT NULL DEFAULT 1 CHECK (academy_level BETWEEN 1 AND 10),
  reputation       INT NOT NULL DEFAULT 50 CHECK (reputation BETWEEN 0 AND 100),
  formation        public.formation NOT NULL DEFAULT '4-3-3',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id)
);
CREATE UNIQUE INDEX clubs_wallet_key ON public.clubs (lower(wallet_address)) WHERE wallet_address IS NOT NULL;

GRANT SELECT, INSERT, UPDATE ON public.clubs TO authenticated;
GRANT SELECT ON public.clubs TO anon;              -- vitrine pública de clubes
GRANT ALL ON public.clubs TO service_role;
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "clubs public read"   ON public.clubs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "clubs owner insert" ON public.clubs FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "clubs owner update" ON public.clubs FOR UPDATE TO authenticated USING (auth.uid() = owner_id);

-- ---------- PLAYER (NFT) ----------
CREATE TABLE public.players (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id        UUID REFERENCES public.clubs(id) ON DELETE SET NULL,  -- null = agente livre / mercado
  name           TEXT NOT NULL,
  age            SMALLINT NOT NULL CHECK (age BETWEEN 16 AND 40),
  position       public.player_position NOT NULL,
  -- atributos 0-100
  speed          SMALLINT NOT NULL CHECK (speed      BETWEEN 0 AND 100),
  passing        SMALLINT NOT NULL CHECK (passing    BETWEEN 0 AND 100),
  finishing      SMALLINT NOT NULL CHECK (finishing  BETWEEN 0 AND 100),
  defending      SMALLINT NOT NULL CHECK (defending  BETWEEN 0 AND 100),
  stamina_attr   SMALLINT NOT NULL CHECK (stamina_attr BETWEEN 0 AND 100), -- fôlego (atributo)
  overall        SMALLINT NOT NULL CHECK (overall    BETWEEN 0 AND 100),
  level          public.player_level  NOT NULL DEFAULT 'BRONZE',
  rarity         public.player_rarity NOT NULL DEFAULT 'COMUM',
  -- ciclo de vida
  condition      SMALLINT NOT NULL DEFAULT 100 CHECK (condition BETWEEN 0 AND 100), -- fôlego atual
  wear           SMALLINT NOT NULL DEFAULT 0   CHECK (wear BETWEEN 0 AND 100),
  salary         BIGINT NOT NULL DEFAULT 0 CHECK (salary >= 0),
  market_value   BIGINT NOT NULL DEFAULT 0 CHECK (market_value >= 0),
  -- NFT
  nft_status     public.nft_status NOT NULL DEFAULT 'OFFCHAIN',
  token_id       TEXT,
  contract_address TEXT,
  chain_id       INT,
  minted_at      TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT players_minted_needs_token
    CHECK (nft_status <> 'MINTED' OR (token_id IS NOT NULL AND contract_address IS NOT NULL))
);
CREATE INDEX players_club_idx ON public.players (club_id);
CREATE INDEX players_market_idx ON public.players (position, overall DESC) WHERE club_id IS NULL;
CREATE UNIQUE INDEX players_token_key ON public.players (chain_id, lower(contract_address), token_id)
  WHERE token_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE ON public.players TO authenticated;
GRANT SELECT ON public.players TO anon;            -- vitrine pública de atletas
GRANT ALL ON public.players TO service_role;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "players public read" ON public.players FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "players owner write" ON public.players FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.clubs c WHERE c.id = players.club_id AND c.owner_id = auth.uid()));

-- ---------- MATCH X1 ----------
CREATE TABLE public.matches_x1 (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player1_id         UUID NOT NULL REFERENCES public.clubs(id) ON DELETE RESTRICT, -- clube desafiante
  player2_id         UUID REFERENCES public.clubs(id) ON DELETE RESTRICT,          -- null enquanto em matchmaking
  stake_amount       BIGINT NOT NULL CHECK (stake_amount > 0),
  fee_bps            SMALLINT NOT NULL DEFAULT 500 CHECK (fee_bps BETWEEN 0 AND 2000), -- 500 = 5%
  fee_amount         BIGINT NOT NULL DEFAULT 0 CHECK (fee_amount >= 0),
  score_home         SMALLINT CHECK (score_home >= 0),
  score_away         SMALLINT CHECK (score_away >= 0),
  winner_club_id     UUID REFERENCES public.clubs(id) ON DELETE SET NULL,          -- null = empate
  status             public.x1_status NOT NULL DEFAULT 'MATCHMAKING',
  payment_status     public.payment_status NOT NULL DEFAULT 'PENDING',
  rng_seed           TEXT NOT NULL,                                                -- simulação determinística
  idempotency_key    TEXT NOT NULL UNIQUE,                                         -- evita pagamento duplo
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  settled_at         TIMESTAMPTZ,
  CONSTRAINT x1_distinct_clubs CHECK (player2_id IS NULL OR player1_id <> player2_id),
  CONSTRAINT x1_settled_has_score
    CHECK (status <> 'SETTLED' OR (score_home IS NOT NULL AND score_away IS NOT NULL))
);
CREATE INDEX x1_open_idx ON public.matches_x1 (status, stake_amount) WHERE status = 'MATCHMAKING';
CREATE INDEX x1_club_idx ON public.matches_x1 (player1_id, player2_id);

GRANT SELECT ON public.matches_x1 TO authenticated;
GRANT ALL ON public.matches_x1 TO service_role;    -- escrow/liquidação só via servidor
ALTER TABLE public.matches_x1 ENABLE ROW LEVEL SECURITY;
CREATE POLICY "x1 participants read" ON public.matches_x1 FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.clubs c
    WHERE c.owner_id = auth.uid() AND c.id IN (matches_x1.player1_id, matches_x1.player2_id)
  ));

-- ---------- LEDGER DE MOEDAS (faucets/sinks auditáveis) ----------
CREATE TABLE public.coin_ledger (
  id           BIGSERIAL PRIMARY KEY,
  club_id      UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  delta        BIGINT NOT NULL,
  reason       TEXT NOT NULL,   -- 'x1_stake' | 'x1_payout' | 'gacha' | 'salary' | 'ticket' | 'burn' ...
  match_x1_id  UUID REFERENCES public.matches_x1(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX coin_ledger_club_idx ON public.coin_ledger (club_id, created_at DESC);

GRANT SELECT ON public.coin_ledger TO authenticated;
GRANT ALL ON public.coin_ledger TO service_role;
ALTER TABLE public.coin_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ledger owner read" ON public.coin_ledger FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.clubs c WHERE c.id = coin_ledger.club_id AND c.owner_id = auth.uid()));
