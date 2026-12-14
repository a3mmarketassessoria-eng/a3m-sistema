-- Norte da conta: a meta e o foco do momento, que abrem o review de segunda.
alter table clientes
  add column if not exists meta text not null default '',
  add column if not exists meta_porque text not null default '',
  add column if not exists meta_referencia text not null default '',
  add column if not exists foco_atual text not null default '',
  add column if not exists pergunta_numeros text not null default '';
