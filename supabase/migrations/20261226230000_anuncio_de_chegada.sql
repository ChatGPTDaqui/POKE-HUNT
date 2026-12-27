-- Aviso de jogador novo (aba Dicas do chat, 26/12/2026, pedido do dono): quem
-- está logado vê "Fulano acabou de chegar" e pode dar boas-vindas. Mesmo canal e
-- mesma forma do anúncio de shiny; só o nome do treinador sai. Nome provisório
-- ("Treinador") não é anunciado.
begin;

create or replace function public.anunciar_chegada_ao_vivo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(new.trainer_name, '') = '' or new.trainer_name ~ '^Treinador(#|$)' then
    return null;
  end if;
  perform realtime.send(
    jsonb_build_object('trainer_name', new.trainer_name),
    'chegou',
    tg_table_schema || ':chat',
    true
  );
  return null;
exception when others then
  return null;
end;
$$;

revoke all on function public.anunciar_chegada_ao_vivo() from public, anon, authenticated;

drop trigger if exists chegada_ao_vivo on public.players;
create trigger chegada_ao_vivo after insert on public.players
  for each row execute function public.anunciar_chegada_ao_vivo();
drop trigger if exists chegada_ao_vivo on dev.players;
create trigger chegada_ao_vivo after insert on dev.players
  for each row execute function public.anunciar_chegada_ao_vivo();

commit;
