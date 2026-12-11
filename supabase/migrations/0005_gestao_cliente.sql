-- Aba "Gestão do cliente": onboarding, documentação do mês e acompanhamento,
-- com os mesmos status da lista "Gestão do cliente" do ClickUp.
create type categoria_gestao as enum ('onboarding', 'documentacao', 'acompanhamento');
create type status_gestao as enum ('a_iniciar', 'em_andamento', 'aguardando_cliente', 'aguardando_interno', 'em_risco', 'concluido', 'cancelado');

create table itens_gestao (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id) on delete cascade,
  categoria categoria_gestao not null,
  titulo text not null,
  nota text not null default '',
  prazo date,
  status status_gestao not null default 'a_iniciar',
  criado_em timestamptz not null default now()
);
create index itens_gestao_cliente_idx on itens_gestao (cliente_id, categoria, status);

alter table itens_gestao enable row level security;
create policy equipe_total on itens_gestao for all to authenticated using (eh_equipe()) with check (eh_equipe());
grant select, insert, update, delete on itens_gestao to authenticated, service_role;
revoke all on itens_gestao from anon;
grant usage on type categoria_gestao, status_gestao to authenticated, service_role;

-- Onboarding padrão para clientes que ainda não têm nenhum item
insert into itens_gestao (cliente_id, categoria, titulo, status)
select c.id, 'onboarding', x.titulo, 'a_iniciar'
from clientes c
cross join (values ('Ficha de onboarding'), ('Tom de voz'), ('Posicionamento da marca'), ('Acessos às redes'),
                   ('Diagnóstico de conteúdo'), ('Google Meu Negócio'), ('Brand kit visual')) as x(titulo)
where not exists (select 1 from itens_gestao i where i.cliente_id = c.id);
