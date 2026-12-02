// Gera a migration do Top da liga e do cartão do rival no PvP (public + dev).
// Uso: node scripts/gerar-migration-top-e-confronto-pvp.mjs [AAAAMMDDhhmmss]
// Uma migration APLICADA nunca é reescrita: mudança nova vira outra migration.
//
// - top_da_liga_pvp(): os 10 primeiros da LIGA do jogador (Ouro I a III juntos),
//   por divisão e PDL, mais a posição dele. Bots ficam de fora.
// - cartao_pvp(p_user): o que a tela de confronto mostra do rival (nome, foto,
//   título, divisão, PDL e moldura). Bot ou sem rank vem sem divisão.
// Só leitura, security definer, sem acesso para anon.
import { writeFileSync } from 'node:fs'

const [carimbo = '20261202200000'] = process.argv.slice(2)

const sql = (S, cab) => `${cab}
begin;

create or replace function ${S}._cartao_pvp_json(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ${S}
as $$
  select jsonb_build_object(
    'user_id', p.user_id,
    'nome', p.trainer_name,
    'avatar', p.avatar,
    'titulo', p.titulo,
    'bot', exists (select 1 from ${S}.pvp_bots b where b.user_id = p.user_id),
    'divisao', r.divisao,
    'pdl', r.pdl,
    'moldura', r.moldura_equipada
  )
  from ${S}.players p
  left join ${S}.pvp_rank r on r.user_id = p.user_id
  where p.user_id = p_user
$$;

create or replace function ${S}.cartao_pvp(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ${S}
as $$
begin
  if auth.uid() is null then raise exception 'sem sessao autenticada'; end if;
  return ${S}._cartao_pvp_json(p_user);
end
$$;

create or replace function ${S}.top_da_liga_pvp()
returns jsonb
language plpgsql
security definer
set search_path = ${S}
as $$
declare
  v_eu uuid := auth.uid();
  v_r ${S}.pvp_rank;
  v_lo int;
  v_hi int;
  v_top jsonb;
  v_pos int;
  v_total int;
begin
  if v_eu is null then raise exception 'sem sessao autenticada'; end if;
  v_r := ${S}.pvp_garantir_rank(v_eu);
  v_lo := (${S}._indice_divisao_pvp(v_r.divisao) / 3) * 3;
  v_hi := least(v_lo + 2, 15);

  with liga as (
    select r.user_id, r.divisao, r.pdl,
           row_number() over (order by ${S}._indice_divisao_pvp(r.divisao) desc, r.pdl desc, r.vitorias desc, r.user_id) as pos
      from ${S}.pvp_rank r
     where ${S}._indice_divisao_pvp(r.divisao) between v_lo and v_hi
       and not exists (select 1 from ${S}.pvp_bots b where b.user_id = r.user_id)
  )
  select
    coalesce((select jsonb_agg(${S}._cartao_pvp_json(l.user_id) || jsonb_build_object('posicao', l.pos) order by l.pos)
                from liga l where l.pos <= 10), '[]'::jsonb),
    (select l.pos from liga l where l.user_id = v_eu),
    (select count(*) from liga)
  into v_top, v_pos, v_total;

  return jsonb_build_object('divisao', v_r.divisao, 'posicao', v_pos, 'total', v_total, 'top', v_top);
end
$$;

revoke execute on function ${S}._cartao_pvp_json(uuid) from public, anon, authenticated;
revoke execute on function ${S}.cartao_pvp(uuid) from anon;
revoke execute on function ${S}.top_da_liga_pvp() from anon;
grant execute on function ${S}.cartao_pvp(uuid) to authenticated;
grant execute on function ${S}.top_da_liga_pvp() to authenticated;

commit;
`

const cab = (S) => `-- Top da liga e cartão do rival no PvP (${S}).
-- Gerada por scripts/gerar-migration-top-e-confronto-pvp.mjs; não editar à mão.`

writeFileSync(`supabase/migrations/${carimbo}_pvp_top_e_confronto_public.sql`, sql('public', cab('public')))
const dev = String(BigInt(carimbo) + 1n)
writeFileSync(`supabase/migrations/${dev}_pvp_top_e_confronto_dev.sql`, sql('dev', cab('dev')))
console.log('ok', carimbo, dev)
