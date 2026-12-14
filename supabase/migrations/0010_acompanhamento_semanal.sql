-- Acompanhamento semanal: o que foi pedido para a cliente, o que ficou com a A3M,
-- o que foi feito e o que não foi. Toda segunda vira o review da semana para a cliente.

alter table clientes add column if not exists contato_nome text not null default '';

create table combinados (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id) on delete cascade,
  semana date not null,                       -- segunda-feira da semana em que foi combinado
  lado text not null check (lado in ('cliente', 'a3m')),
  area text not null default 'outro' check (area in ('conteudo', 'stories', 'vendas', 'outro')),
  titulo text not null,
  detalhe text not null default '',
  prazo date,
  status text not null default 'pendente' check (status in ('pendente', 'feito', 'nao_feito', 'adiado')),
  resultado text not null default '',         -- o que aconteceu de fato
  origem text not null default '',            -- de onde veio (mensagem de 10/12, reunião...)
  concluido_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index combinados_idx on combinados (cliente_id, semana, lado);
create trigger combinados_atualizado before update on combinados
  for each row execute function tocar_atualizado();

create table revisoes_semana (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id) on delete cascade,
  semana date not null,                       -- segunda-feira da semana revisada
  mensagem text not null default '',
  enviada_em timestamptz,
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, semana)
);
create trigger revisoes_semana_atualizado before update on revisoes_semana
  for each row execute function tocar_atualizado();

alter table combinados enable row level security;
alter table revisoes_semana enable row level security;
create policy equipe_total on combinados for all to authenticated using (eh_equipe()) with check (eh_equipe());
create policy equipe_total on revisoes_semana for all to authenticated using (eh_equipe()) with check (eh_equipe());
revoke all on combinados, revisoes_semana from anon;
grant select, insert, update, delete on combinados, revisoes_semana to authenticated, service_role;
