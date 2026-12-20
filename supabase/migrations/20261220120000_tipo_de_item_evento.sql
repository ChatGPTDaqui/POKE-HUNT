-- Valor novo de enum precisa estar commitado antes de ser usado.
alter type public.item_kind add value if not exists 'evento';
alter type dev.item_kind add value if not exists 'evento';
