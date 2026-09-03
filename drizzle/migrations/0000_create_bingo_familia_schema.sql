-- ===== ENUMS =====
CREATE TYPE public.app_role AS ENUM ('admin');
CREATE TYPE public.sale_status AS ENUM ('PENDENTE', 'PAGO', 'CANCELADO');
CREATE TYPE public.payment_method AS ENUM ('DINHEIRO', 'PIX');
CREATE TYPE public.payment_status AS ENUM ('PENDENTE', 'CONFIRMADO', 'CANCELADO');
CREATE TYPE public.confirmation_type AS ENUM ('MANUAL', 'AUTOMATICO');
CREATE TYPE public.card_status AS ENUM ('ATIVA', 'CANCELADA', 'PREMIADA');
CREATE TYPE public.round_status AS ENUM ('AGUARDANDO', 'EM_ANDAMENTO', 'ENCERRADA');
CREATE TYPE public.win_criteria AS ENUM ('CARTELA_CHEIA', 'LINHA', 'COLUNA', 'DIAGONAL');

-- ===== ROLES =====
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin'::public.app_role)
$$;

CREATE POLICY "roles self read" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- Primeiro usuário cadastrado torna-se administrador do evento.
CREATE OR REPLACE FUNCTION public.bootstrap_first_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created_bootstrap_admin
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.bootstrap_first_admin();

-- ===== SETTINGS =====
CREATE TABLE public.settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL DEFAULT 'Bingo da Família',
  ticket_price NUMERIC(10,2) NOT NULL DEFAULT 10.00 CHECK (ticket_price >= 0),
  pix_key TEXT,
  pix_receiver_name TEXT,
  win_criteria public.win_criteria NOT NULL DEFAULT 'CARTELA_CHEIA',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.settings TO anon;
GRANT SELECT, INSERT, UPDATE ON public.settings TO authenticated;
GRANT ALL ON public.settings TO service_role;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "settings public read" ON public.settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "settings admin insert" ON public.settings FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "settings admin update" ON public.settings FOR UPDATE TO authenticated USING (public.is_admin());

INSERT INTO public.settings (event_name, ticket_price, pix_key, pix_receiver_name, win_criteria)
VALUES ('Bingo da Família — Festa Junina Beneficente', 10.00, 'pix@bingodafamilia.com', 'Família Bingo', 'CARTELA_CHEIA');

-- ===== SALES =====
CREATE TABLE public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_name TEXT NOT NULL,
  participant_phone TEXT,
  total_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  payment_method public.payment_method,
  status public.sale_status NOT NULL DEFAULT 'PENDENTE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sales_status_idx ON public.sales (status, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.sales TO authenticated;
GRANT ALL ON public.sales TO service_role;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sales admin all" ON public.sales FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ===== PAYMENTS =====
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  method public.payment_method NOT NULL,
  status public.payment_status NOT NULL DEFAULT 'PENDENTE',
  confirmation_type public.confirmation_type NOT NULL DEFAULT 'MANUAL',
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX payments_sale_idx ON public.payments (sale_id);
GRANT SELECT, INSERT, UPDATE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payments admin all" ON public.payments FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ===== CARDS =====
CREATE TABLE public.cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_uuid UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  card_number INTEGER NOT NULL UNIQUE,
  sale_id UUID REFERENCES public.sales(id) ON DELETE SET NULL,
  participant_name TEXT NOT NULL,
  numbers_matrix JSONB NOT NULL,
  status public.card_status NOT NULL DEFAULT 'ATIVA',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX cards_sale_idx ON public.cards (sale_id);
CREATE SEQUENCE public.card_number_seq START 1001 OWNED BY public.cards.card_number;
ALTER TABLE public.cards ALTER COLUMN card_number SET DEFAULT nextval('public.card_number_seq');
GRANT SELECT ON public.cards TO anon;
GRANT SELECT, INSERT, UPDATE ON public.cards TO authenticated;
GRANT ALL ON public.cards TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.card_number_seq TO authenticated, service_role;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
-- Cartela é pública: o link /cartela/:token só é conhecido por quem comprou.
CREATE POLICY "cards public read" ON public.cards FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "cards admin insert" ON public.cards FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "cards admin update" ON public.cards FOR UPDATE TO authenticated USING (public.is_admin());

-- ===== ROUNDS =====
CREATE TABLE public.rounds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  round_number INTEGER NOT NULL UNIQUE,
  status public.round_status NOT NULL DEFAULT 'AGUARDANDO',
  win_criteria public.win_criteria NOT NULL DEFAULT 'CARTELA_CHEIA',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ
);
GRANT SELECT ON public.rounds TO anon;
GRANT SELECT, INSERT, UPDATE ON public.rounds TO authenticated;
GRANT ALL ON public.rounds TO service_role;
ALTER TABLE public.rounds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rounds public read" ON public.rounds FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "rounds admin insert" ON public.rounds FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "rounds admin update" ON public.rounds FOR UPDATE TO authenticated USING (public.is_admin());

-- ===== DRAWS =====
CREATE TABLE public.draws (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id UUID NOT NULL REFERENCES public.rounds(id) ON DELETE CASCADE,
  drawn_number SMALLINT NOT NULL CHECK (drawn_number BETWEEN 1 AND 75),
  draw_order INTEGER NOT NULL,
  drawn_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (round_id, drawn_number),
  UNIQUE (round_id, draw_order)
);
CREATE INDEX draws_round_idx ON public.draws (round_id, draw_order);
GRANT SELECT ON public.draws TO anon;
GRANT SELECT, INSERT ON public.draws TO authenticated;
GRANT ALL ON public.draws TO service_role;
ALTER TABLE public.draws ENABLE ROW LEVEL SECURITY;
CREATE POLICY "draws public read" ON public.draws FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "draws admin insert" ON public.draws FOR INSERT TO authenticated WITH CHECK (public.is_admin());

-- ===== WINNERS =====
CREATE TABLE public.winners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id UUID NOT NULL REFERENCES public.rounds(id) ON DELETE CASCADE,
  card_id UUID NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  final_number SMALLINT,
  drawn_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (round_id, card_id)
);
GRANT SELECT ON public.winners TO anon;
GRANT SELECT, INSERT ON public.winners TO authenticated;
GRANT ALL ON public.winners TO service_role;
ALTER TABLE public.winners ENABLE ROW LEVEL SECURITY;
CREATE POLICY "winners public read" ON public.winners FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "winners admin insert" ON public.winners FOR INSERT TO authenticated WITH CHECK (public.is_admin());

-- ===== AUDIT LOGS =====
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_idx ON public.audit_logs (created_at DESC);
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit admin read" ON public.audit_logs FOR SELECT TO authenticated USING (public.is_admin());
CREATE POLICY "audit admin insert" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (public.is_admin());

-- ===== REALTIME (telão) =====
ALTER PUBLICATION supabase_realtime ADD TABLE public.draws;
ALTER PUBLICATION supabase_realtime ADD TABLE public.rounds;
ALTER PUBLICATION supabase_realtime ADD TABLE public.winners;
