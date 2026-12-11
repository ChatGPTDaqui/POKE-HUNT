-- Admin do jogo (10/12/2026, pedido do dono): oreisviana era um dev que saiu da
-- equipe e o dono nao tem acesso a conta dele. A conta Vinny (a do dono) passa a
-- ser a unica admin, e o acesso antigo e revogado. As RPCs de wipe e as telas de
-- admin dependem de `public.is_admin()`, que le esta tabela.
delete from public.admins where user_id = '0077472e-971a-44d2-97cf-2de4d7198573';
-- Condicional: no banco descartavel do CI a conta nao existe (FK em auth.users).
insert into public.admins (user_id)
select u.id from auth.users u where u.id = '3952c56c-7313-4cf4-88ed-5ecae8025911'
on conflict do nothing;
