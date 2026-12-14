-- Base do cliente: tudo o que a equipe precisa saber sobre cada cliente, num lugar só.
-- Estratégia, posicionamento, calendários e roteiros, contatos, reuniões e arquivos de referência.
-- Só a equipe vê. O Claude lê e escreve por aqui (skill/plugin) e a cópia em arquivos vai para o GitHub.

create table documentos_cliente (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id) on delete cascade,
  categoria text not null default 'outro'
    check (categoria in ('posicionamento', 'estrategia', 'calendarios', 'contatos', 'reunioes', 'arquivos', 'outro')),
  titulo text not null,
  conteudo text not null default '',
  fontes text not null default '',          -- de onde veio (conversa, documento do Drive), uma por linha
  ordem int not null default 0,
  atualizado_por text not null default '',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index documentos_cliente_idx on documentos_cliente (cliente_id, categoria, ordem);
create trigger documentos_cliente_atualizado before update on documentos_cliente
  for each row execute function tocar_atualizado();

alter table documentos_cliente enable row level security;
create policy equipe_total on documentos_cliente for all to authenticated using (eh_equipe()) with check (eh_equipe());
revoke all on documentos_cliente from anon;
grant select, insert, update, delete on documentos_cliente to authenticated, service_role;
