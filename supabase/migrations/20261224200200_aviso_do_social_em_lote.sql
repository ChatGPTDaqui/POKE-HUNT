-- 24/12/2026 (ultra auditoria, onda 5): marcar uma conversa como lida (ou apagar
-- um fio) avisava o destinatario UMA VEZ POR LINHA, e cada aviso fazia a tela
-- recarregar. UPDATE e DELETE passam a avisar uma vez por COMANDO e jogador.
-- INSERT continua por linha: a conversa aberta anexa a mensagem que chegou no
-- payload. Cliente antigo e compativel: so le o payload do INSERT.
-- Um arquivo so para os dois schemas: a funcao le o schema do proprio trigger.
create or replace function public.avisar_social_em_lote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  quem uuid;
begin
  for quem in select distinct l.para_id from linhas l where l.para_id is not null loop
    perform realtime.send(
      jsonb_build_object('tabela', tg_table_name), tg_op,
      tg_table_schema || ':social:' || quem::text, true
    );
  end loop;
  return null;
exception when others then
  return null;
end;
$$;
revoke all on function public.avisar_social_em_lote() from public, anon, authenticated;

drop trigger if exists social_ao_vivo on public.mail_messages;
create trigger social_ao_vivo after insert on public.mail_messages
  for each row execute function public.avisar_social_ao_vivo();
drop trigger if exists social_ao_vivo_update on public.mail_messages;
create trigger social_ao_vivo_update after update on public.mail_messages
  referencing new table as linhas
  for each statement execute function public.avisar_social_em_lote();
drop trigger if exists social_ao_vivo_delete on public.mail_messages;
create trigger social_ao_vivo_delete after delete on public.mail_messages
  referencing old table as linhas
  for each statement execute function public.avisar_social_em_lote();

drop trigger if exists social_ao_vivo on dev.mail_messages;
create trigger social_ao_vivo after insert on dev.mail_messages
  for each row execute function public.avisar_social_ao_vivo();
drop trigger if exists social_ao_vivo_update on dev.mail_messages;
create trigger social_ao_vivo_update after update on dev.mail_messages
  referencing new table as linhas
  for each statement execute function public.avisar_social_em_lote();
drop trigger if exists social_ao_vivo_delete on dev.mail_messages;
create trigger social_ao_vivo_delete after delete on dev.mail_messages
  referencing old table as linhas
  for each statement execute function public.avisar_social_em_lote();
