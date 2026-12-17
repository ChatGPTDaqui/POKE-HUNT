-- Jogador pode mandar mais de 5 sugestões por dia (17/12/2026): o teto anti-spam sobe para 30.
begin;

create or replace function public.enviar_sugestao(p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_texto text := btrim(coalesce(p_texto, ''));
begin
  if v_user is null then raise exception 'sem sessão'; end if;
  if char_length(v_texto) < 3 then raise exception 'sugestão muito curta'; end if;
  if char_length(v_texto) > 1000 then raise exception 'sugestão muito longa (máximo 1000 caracteres)'; end if;
  -- Limite contra spam: 30 por jogador a cada 24 h.
  if (select count(*) from public.sugestoes where user_id = v_user and criada_em > now() - interval '24 hours') >= 30 then
    raise exception 'limite de 30 sugestões por dia atingido';
  end if;
  insert into public.sugestoes (user_id, texto) values (v_user, v_texto);
end;
$$;

commit;
