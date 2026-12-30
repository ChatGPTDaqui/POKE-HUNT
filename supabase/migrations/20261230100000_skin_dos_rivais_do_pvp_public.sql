-- Os rivais canonicos do PvP apareciam todos de Mochileiro: o reset global de
-- 11/12/2026 zerou a skin de todo mundo, e eles nao tem como escolher de novo.
-- Agatha e Blaine ainda nao tem folha: ficam gravadas e passam a aparecer quando
-- a arte entrar.
update public.players p
   set skin_treinador = s.skin
  from (values
    ('Red', 'red'), ('Blue', 'blue'), ('Giovanni', 'giovanni'), ('Lance', 'lance'),
    ('Agatha', 'agatha'), ('Blaine', 'blaine'), ('Steven Stone', 'steven'),
    ('Wallace', 'wallace'), ('Maxie', 'maxie'), ('Ash', 'ash')
  ) as s(nome, skin)
 where p.trainer_name = s.nome
   and exists (select 1 from public.pvp_bots b where b.user_id = p.user_id);
