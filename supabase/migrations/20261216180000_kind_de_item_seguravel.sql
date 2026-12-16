-- Valor novo de enum precisa estar commitado antes de ser usado: por isso um
-- arquivo so pra ele (public e dev), antes do par de catalogo e RPCs.
alter type public.item_kind add value if not exists 'held';
alter type dev.item_kind add value if not exists 'held';
