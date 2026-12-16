-- So dev: 1 Leftovers e 1 Charcoal para a conta do dono testar os itens
-- seguraveis (o drop mais comum e 1/3.000). Nao tem par em public de proposito.
-- Banco sem essa conta (CI): nao insere nada.
insert into dev.player_items (user_id, item_id, quantity)
select p.user_id, i.id, 1
from dev.players p
join dev.items i on i.id in ('leftovers', 'charcoal')
where p.user_id = '3952c56c-7313-4cf4-88ed-5ecae8025911'
on conflict (user_id, item_id) do update set quantity = dev.player_items.quantity + 1;
