-- Nome curto do cliente usado no padrão de nomenclatura: [POST 07] [ISABELLE] [DEZEMBRO]
alter table clientes add column if not exists apelido text not null default '';
update clientes set apelido = upper(split_part(nome, ' ', 1)) where apelido = '';
