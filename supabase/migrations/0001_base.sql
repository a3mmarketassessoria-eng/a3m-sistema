-- A3M · Sistema de operação e link do cliente
-- Base de dados: equipe, clientes, demandas, mídia, comentários, tarefas da cliente,
-- mensagens prontas e entradas de áudio/conversa. Segurança por RLS.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tipos
create type papel_equipe as enum ('admin', 'equipe');

-- Mesmos status do "Espaço das demandas" no ClickUp, mais "publicado" no fim.
create type status_demanda as enum (
  'direcionamento_criativo',
  'aguardando_material',
  'copy',
  'aprovacao_copy',
  'design',
  'para_aprovacao',
  'aprovado',      -- "feito" no ClickUp: aprovado pela cliente, pronto para postar
  'publicado'      -- "complete" no ClickUp
);

create type formato_conteudo as enum ('reels', 'carrossel', 'post', 'stories', 'arte', 'outro');
create type prioridade as enum ('alta', 'media', 'baixa');
create type tipo_midia as enum ('video', 'imagem');
create type autor_tipo as enum ('equipe', 'cliente', 'sistema');
create type tipo_entrada as enum ('audio', 'arquivo', 'conversa');
create type tipo_item_entrada as enum ('tarefa_cliente', 'tarefa_a3m', 'duvida', 'decisao');

-- ---------------------------------------------------------------- equipe
create table perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  papel papel_equipe not null default 'equipe',
  criado_em timestamptz not null default now()
);

-- Quem está logado é da equipe? Usado em todas as regras de acesso.
create or replace function eh_equipe() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid());
$$;

-- ---------------------------------------------------------------- clientes
create table clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  -- Token do link da cliente. Longo e aleatório: quem tem o link vê a central.
  link_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  link_ativo boolean not null default true,
  -- Paleta da cliente para a visão dela
  cor_fundo text not null default '#F7F1EB',
  cor_texto text not null default '#3A2A23',
  cor_destaque text not null default '#A65F44',
  fase_trilha text not null default 'Posicionamento',
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------- demandas
create table demandas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id) on delete cascade,
  titulo text not null,
  formato formato_conteudo not null default 'reels',
  status status_demanda not null default 'direcionamento_criativo',
  prioridade prioridade not null default 'media',
  responsavel_id uuid references perfis (id) on delete set null,
  entrega date,                     -- única data: entrega de quem está com a demanda
  data_publicacao timestamptz,      -- quando vai ao ar (aparece para a cliente)
  brief text not null default '',
  legenda text not null default '', -- legenda que a cliente vê na aprovação
  link_cru text not null default '',
  link_editado text not null default '',
  roteiro text not null default '',
  referencia text not null default '',
  tags text[] not null default '{}', -- hoje só 'alteracao'
  visivel_cliente boolean not null default true,
  criado_por uuid references perfis (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index demandas_cliente_idx on demandas (cliente_id, status, entrega);
create index demandas_responsavel_idx on demandas (responsavel_id, entrega);

create or replace function tocar_atualizado() returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;
create trigger demandas_atualizado before update on demandas
  for each row execute function tocar_atualizado();

-- ---------------------------------------------------------------- mídia
-- Cada envio da Emilly vira uma versão. A versão "atual" é a que a cliente vê.
create table midias (
  id uuid primary key default gen_random_uuid(),
  demanda_id uuid not null references demandas (id) on delete cascade,
  tipo tipo_midia not null,
  caminho text not null,        -- arquivo no bucket "midia"
  capa_caminho text,            -- capa (jpg) no bucket "midia"
  ordem int not null default 0, -- posição dentro de um carrossel
  versao int not null default 1,
  atual boolean not null default true,
  nome_original text,
  tamanho_bytes bigint,
  enviado_por uuid references perfis (id) on delete set null,
  criado_em timestamptz not null default now()
);
create index midias_demanda_idx on midias (demanda_id, atual, ordem);

-- ---------------------------------------------------------------- conversa e histórico
create table comentarios (
  id uuid primary key default gen_random_uuid(),
  demanda_id uuid not null references demandas (id) on delete cascade,
  autor autor_tipo not null,
  autor_id uuid references perfis (id) on delete set null,
  autor_nome text not null,
  texto text not null,
  interno boolean not null default false, -- comentário interno nunca vai para o link
  criado_em timestamptz not null default now()
);
create index comentarios_demanda_idx on comentarios (demanda_id, criado_em);

-- ---------------------------------------------------------------- lado da cliente
create table tarefas_cliente (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id) on delete cascade,
  titulo text not null,
  detalhe text not null default '',
  prazo date,
  feita boolean not null default false,
  feita_em timestamptz,
  visivel boolean not null default true,
  origem text not null default '', -- ex.: "reunião de 08/12", "áudio de 09/12"
  criado_em timestamptz not null default now()
);

create table comentarios_tarefa (
  id uuid primary key default gen_random_uuid(),
  tarefa_id uuid not null references tarefas_cliente (id) on delete cascade,
  autor autor_tipo not null,
  autor_nome text not null,
  texto text not null,
  criado_em timestamptz not null default now()
);

create table mensagens_prontas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id) on delete cascade,
  contexto text not null default '', -- "Para as clientes do plano mensal · WhatsApp"
  texto text not null,
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------- entradas de áudio/conversa
create table entradas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references clientes (id) on delete set null,
  tipo tipo_entrada not null,
  caminho text,             -- áudio/arquivo no bucket "entradas" (só equipe)
  conteudo text,            -- conversa colada ou transcrição
  resumo text,
  revisada boolean not null default false,
  criado_por uuid references perfis (id) on delete set null,
  criado_em timestamptz not null default now()
);

create table itens_entrada (
  id uuid primary key default gen_random_uuid(),
  entrada_id uuid not null references entradas (id) on delete cascade,
  tipo tipo_item_entrada not null,
  texto text not null,
  meta text not null default '',
  trecho text not null default '',
  vai_para_link boolean not null default false,
  publicado boolean not null default false,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------- RLS
-- Equipe logada: acesso total. Cliente: nenhum acesso direto às tabelas.
-- O link da cliente passa só pelas funções abaixo, validando o token.
do $$
declare t text;
begin
  foreach t in array array['perfis','clientes','demandas','midias','comentarios','tarefas_cliente',
                           'comentarios_tarefa','mensagens_prontas','entradas','itens_entrada'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy equipe_total on %I for all to authenticated using (eh_equipe()) with check (eh_equipe())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- funções do link da cliente
-- Resolve o token em cliente. Link desativado ou token errado: nada.
create or replace function cliente_por_token(p_token text) returns clientes
language sql stable security definer set search_path = public as $$
  select * from clientes where link_token = p_token and link_ativo and ativo;
$$;

-- Cliente aprova ou pede ajuste de uma demanda que está "para aprovação".
--   aprovar  -> status aprovado
--   ajuste   -> volta para design, ganha tag 'alteracao', comentário da cliente entra na conversa
create or replace function cliente_responder(p_token text, p_demanda uuid, p_acao text, p_texto text default '')
returns status_demanda
language plpgsql security definer set search_path = public as $$
declare
  c clientes;
  d demandas;
begin
  c := cliente_por_token(p_token);
  if c.id is null then raise exception 'link_invalido'; end if;

  select * into d from demandas
   where id = p_demanda and cliente_id = c.id and visivel_cliente
   for update;
  if d.id is null then raise exception 'demanda_nao_encontrada'; end if;
  if d.status <> 'para_aprovacao' then raise exception 'demanda_nao_esta_para_aprovacao'; end if;

  if p_acao = 'aprovar' then
    update demandas set status = 'aprovado' where id = d.id;
    if coalesce(trim(p_texto), '') <> '' then
      insert into comentarios (demanda_id, autor, autor_nome, texto) values (d.id, 'cliente', c.nome, trim(p_texto));
    end if;
    insert into comentarios (demanda_id, autor, autor_nome, texto, interno)
      values (d.id, 'sistema', 'Sistema', c.nome || ' aprovou pelo link.', true);
    return 'aprovado';

  elsif p_acao = 'ajuste' then
    if coalesce(trim(p_texto), '') = '' then raise exception 'ajuste_sem_comentario'; end if;
    update demandas
       set status = 'design',
           tags = case when 'alteracao' = any(tags) then tags else array_append(tags, 'alteracao') end
     where id = d.id;
    insert into comentarios (demanda_id, autor, autor_nome, texto) values (d.id, 'cliente', c.nome, trim(p_texto));
    insert into comentarios (demanda_id, autor, autor_nome, texto, interno)
      values (d.id, 'sistema', 'Sistema', 'Pedido de ajuste pelo link. Tag Alteração adicionada e demanda voltou para Design.', true);
    return 'design';

  else
    raise exception 'acao_invalida';
  end if;
end $$;

-- Cliente comenta numa demanda visível sem mudar o status.
create or replace function cliente_comentar(p_token text, p_demanda uuid, p_texto text)
returns void language plpgsql security definer set search_path = public as $$
declare c clientes;
begin
  c := cliente_por_token(p_token);
  if c.id is null then raise exception 'link_invalido'; end if;
  if coalesce(trim(p_texto), '') = '' then raise exception 'comentario_vazio'; end if;
  if not exists (select 1 from demandas where id = p_demanda and cliente_id = c.id and visivel_cliente) then
    raise exception 'demanda_nao_encontrada';
  end if;
  insert into comentarios (demanda_id, autor, autor_nome, texto) values (p_demanda, 'cliente', c.nome, trim(p_texto));
end $$;

-- Cliente marca/desmarca uma tarefa dela.
create or replace function cliente_marcar_tarefa(p_token text, p_tarefa uuid, p_feita boolean)
returns void language plpgsql security definer set search_path = public as $$
declare c clientes;
begin
  c := cliente_por_token(p_token);
  if c.id is null then raise exception 'link_invalido'; end if;
  update tarefas_cliente
     set feita = p_feita, feita_em = case when p_feita then now() else null end
   where id = p_tarefa and cliente_id = c.id and visivel;
  if not found then raise exception 'tarefa_nao_encontrada'; end if;
end $$;

-- Cliente comenta numa tarefa dela.
create or replace function cliente_comentar_tarefa(p_token text, p_tarefa uuid, p_texto text)
returns void language plpgsql security definer set search_path = public as $$
declare c clientes;
begin
  c := cliente_por_token(p_token);
  if c.id is null then raise exception 'link_invalido'; end if;
  if coalesce(trim(p_texto), '') = '' then raise exception 'comentario_vazio'; end if;
  if not exists (select 1 from tarefas_cliente where id = p_tarefa and cliente_id = c.id and visivel) then
    raise exception 'tarefa_nao_encontrada';
  end if;
  insert into comentarios_tarefa (tarefa_id, autor, autor_nome, texto) values (p_tarefa, 'cliente', c.nome, trim(p_texto));
end $$;

-- O link da cliente só executa estas funções. Leitura de dados para a página
-- é feita no servidor (chave de serviço) depois de validar o token.
revoke all on function cliente_responder(text, uuid, text, text) from public, anon, authenticated;
revoke all on function cliente_comentar(text, uuid, text) from public, anon, authenticated;
revoke all on function cliente_marcar_tarefa(text, uuid, boolean) from public, anon, authenticated;
revoke all on function cliente_comentar_tarefa(text, uuid, text) from public, anon, authenticated;
revoke all on function cliente_por_token(text) from public, anon, authenticated;
grant execute on function cliente_responder(text, uuid, text, text) to service_role;
grant execute on function cliente_comentar(text, uuid, text) to service_role;
grant execute on function cliente_marcar_tarefa(text, uuid, boolean) to service_role;
grant execute on function cliente_comentar_tarefa(text, uuid, text) to service_role;
grant execute on function cliente_por_token(text) to service_role;

-- ---------------------------------------------------------------- armazenamento
-- "midia": vídeos e artes para aprovação (privado; cliente recebe URL assinada temporária)
-- "entradas": áudios e arquivos internos (privado; só equipe)
insert into storage.buckets (id, name, public) values ('midia', 'midia', false), ('entradas', 'entradas', false)
  on conflict (id) do nothing;

create policy equipe_le_arquivos on storage.objects for select to authenticated
  using (bucket_id in ('midia', 'entradas') and eh_equipe());
create policy equipe_envia_arquivos on storage.objects for insert to authenticated
  with check (bucket_id in ('midia', 'entradas') and eh_equipe());
create policy equipe_atualiza_arquivos on storage.objects for update to authenticated
  using (bucket_id in ('midia', 'entradas') and eh_equipe());
create policy equipe_apaga_arquivos on storage.objects for delete to authenticated
  using (bucket_id in ('midia', 'entradas') and eh_equipe());
