-- So dev: 1 Leftovers e 1 Charcoal para a conta de teste (ClaudeTeste) exercitar
-- os itens seguraveis (o drop mais comum e 1/3.000). O par public nao faz nada.
-- Banco sem essa conta (CI): nao insere nada.
insert into dev.player_items (user_id, item_id, quantity)
select p.user_id, i.id, 1
from dev.players p
join dev.items i on i.id in ('leftovers', 'charcoal')
where p.user_id = '7c848f8c-e2cf-469c-b8f7-491b8439b054'
on conflict (user_id, item_id) do update set quantity = dev.player_items.quantity + 1;
-- Aba aberta com saldo velho perde o CAS em vez de apagar os itens.
update dev.players set updated_at = now() where user_id = '7c848f8c-e2cf-469c-b8f7-491b8439b054';
