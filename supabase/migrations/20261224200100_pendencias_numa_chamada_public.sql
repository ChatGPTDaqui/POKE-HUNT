-- 24/12/2026 (ultra auditoria, onda 5): o sino do HUD fazia 7 consultas a cada
-- 5 minutos (conversas, avisos, amigos e 4 do Mercado) para mostrar dois numeros.
-- Aqui saem so os numeros, numa chamada. SECURITY INVOKER: a RLS de cada tabela
-- continua decidindo o que o jogador enxerga.
-- As contas sao as de `resumoDoSocial` (src/hooks/usePendencias.ts):
--   porLer = mensagens de conversa nao lidas + avisos/pedidos pendentes sem anexo
--   anexos = mensagens e avisos com item ou POKE ainda nao coletado
create or replace function public.minhas_pendencias()
returns jsonb
language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_ler integer; v_anexos integer; v_avisos_ler integer; v_avisos_anexos integer;
begin
  if v_user is null then
    raise exception 'nao autenticado' using errcode = '28000';
  end if;
  select count(*) filter (where m.read_at is null),
         count(*) filter (where m.anexo_coletado_em is null and m.anexo_itens <> '[]'::jsonb)
    into v_ler, v_anexos
    from mail_messages m
   where m.para_id = v_user and m.tipo = 'texto' and m.de_id is not null
     and m.excluido_destinatario_em is null;

  select count(*) filter (where a.com_anexo),
         count(*) filter (where not a.com_anexo and a.estado = 'pendente')
    into v_avisos_anexos, v_avisos_ler
    from (
      select m.estado,
             m.anexo_coletado_em is null
               and (coalesce(m.anexo_itens, '[]'::jsonb) <> '[]'::jsonb or m.anexo_poke is not null) as com_anexo
        from mail_messages m
       where m.para_id = v_user and m.tipo <> 'texto' and m.excluido_destinatario_em is null
       -- Mesmo teto da lista que a tela mostra.
       order by m.created_at desc limit 100
    ) a;

  return jsonb_build_object(
    'porLer', v_ler + v_avisos_ler,
    'anexos', v_anexos + v_avisos_anexos,
    'lances', (select count(*) from mercado_ofertas_recebidas o where o.seller_id = v_user)
  );
end $$;

revoke all on function public.minhas_pendencias() from public, anon;
grant execute on function public.minhas_pendencias() to authenticated;
