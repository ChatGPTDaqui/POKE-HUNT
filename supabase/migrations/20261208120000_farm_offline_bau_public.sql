-- 08/12/2026: farm offline por taxa ("bau"). Marca a sessao cuja ausencia ja
-- foi paga, pra o credito ser reivindicado no maximo uma vez (claim atomico
-- `farm_offline_em=is.null` na Edge). Coluna aditiva e anulavel: cliente e
-- servidor publicados ignoram.
ALTER TABLE public.game_sessions ADD COLUMN IF NOT EXISTS farm_offline_em timestamptz NULL;
