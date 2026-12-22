-- 21/12/2026: Berries como itens seguraveis (leva de habilidades e golpes).
--
-- Aditiva e idempotente: so cataloga os tres itens novos. O motor trata a Berry
-- como comida UMA vez por luta e nunca a consome do save (ver
-- src/data/itensSeguraveis.ts#EfeitoSeguravel.berry), entao nenhuma RPC muda.
-- O cliente e o servidor publicados nao conhecem os ids e nao os sorteiam.
insert into public.items (id, name, kind, description, buy_price) values
  ('oran_berry', 'Oran Berry', 'held', 'Uma vez por luta, com metade do HP ou menos, recupera 15% do HP máximo.', null),
  ('sitrus_berry', 'Sitrus Berry', 'held', 'Uma vez por luta, com metade do HP ou menos, recupera 25% do HP máximo.', null),
  ('lum_berry', 'Lum Berry', 'held', 'Uma vez por luta, cura qualquer problema de status assim que ele aparece.', null)
on conflict (id) do update set name = excluded.name, kind = excluded.kind, description = excluded.description, buy_price = null;
