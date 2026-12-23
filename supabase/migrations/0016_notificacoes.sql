-- Sino de notificações da equipe: o que as clientes fazem pelo link (aprovar, pedir ajuste, comentar, marcar tarefa).
create table if not exists notificacoes (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id) on delete cascade,
  demanda_id uuid references demandas(id) on delete cascade,
  tarefa_id uuid references tarefas_cliente(id) on delete cascade,
  tipo text not null check (tipo in ('aprovou', 'ajuste', 'comentou', 'tarefa_feita', 'comentou_tarefa')),
  texto text not null default '',
  criado_em timestamptz not null default now()
);
create index if not exists notificacoes_criado_em on notificacoes (criado_em desc);
alter table notificacoes enable row level security;
create policy equipe_total on notificacoes for all to authenticated using (eh_equipe()) with check (eh_equipe());
grant select, insert, update, delete on notificacoes to authenticated, service_role;
revoke all on notificacoes from anon;

-- Até onde cada pessoa da equipe já viu.
create table if not exists notificacoes_vistas (
  perfil_id uuid primary key references perfis(id) on delete cascade,
  visto_em timestamptz not null default now()
);
alter table notificacoes_vistas enable row level security;
create policy propria on notificacoes_vistas for all to authenticated using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
grant select, insert, update, delete on notificacoes_vistas to authenticated, service_role;
revoke all on notificacoes_vistas from anon;

create or replace function public.cliente_responder(p_token text, p_demanda uuid, p_acao text, p_texto text default '')
 returns status_demanda language plpgsql security definer set search_path to 'public' as $function$
declare
  c clientes;
  d demandas;
begin
  c := cliente_por_token(p_token);
  if c.id is null then raise exception 'link_invalido'; end if;
  select * into d from demandas where id = p_demanda and cliente_id = c.id and visivel_cliente for update;
  if d.id is null then raise exception 'demanda_nao_encontrada'; end if;
  if d.status <> 'para_aprovacao' then raise exception 'demanda_nao_esta_para_aprovacao'; end if;
  if p_acao = 'aprovar' then
    update demandas set status = 'aprovado' where id = d.id;
    if coalesce(trim(p_texto), '') <> '' then
      insert into comentarios (demanda_id, autor, autor_nome, texto) values (d.id, 'cliente', c.nome, trim(p_texto));
    end if;
    insert into comentarios (demanda_id, autor, autor_nome, texto, interno)
      values (d.id, 'sistema', 'Sistema', c.nome || ' aprovou pelo link.', true);
    insert into notificacoes (cliente_id, demanda_id, tipo, texto) values (c.id, d.id, 'aprovou', coalesce(trim(p_texto), ''));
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
    insert into notificacoes (cliente_id, demanda_id, tipo, texto) values (c.id, d.id, 'ajuste', trim(p_texto));
    return 'design';
  else
    raise exception 'acao_invalida';
  end if;
end $function$;

create or replace function public.cliente_comentar(p_token text, p_demanda uuid, p_texto text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare c clientes;
begin
  c := cliente_por_token(p_token);
  if c.id is null then raise exception 'link_invalido'; end if;
  if coalesce(trim(p_texto), '') = '' then raise exception 'comentario_vazio'; end if;
  if not exists (select 1 from demandas where id = p_demanda and cliente_id = c.id and visivel_cliente) then
    raise exception 'demanda_nao_encontrada';
  end if;
  insert into comentarios (demanda_id, autor, autor_nome, texto) values (p_demanda, 'cliente', c.nome, trim(p_texto));
  insert into notificacoes (cliente_id, demanda_id, tipo, texto) values (c.id, p_demanda, 'comentou', trim(p_texto));
end $function$;

create or replace function public.cliente_marcar_tarefa(p_token text, p_tarefa uuid, p_feita boolean)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare c clientes;
begin
  c := cliente_por_token(p_token);
  if c.id is null then raise exception 'link_invalido'; end if;
  update tarefas_cliente
     set feita = p_feita, feita_em = case when p_feita then now() else null end
   where id = p_tarefa and cliente_id = c.id and visivel;
  if not found then raise exception 'tarefa_nao_encontrada'; end if;
  if p_feita then
    insert into notificacoes (cliente_id, tarefa_id, tipo) values (c.id, p_tarefa, 'tarefa_feita');
  end if;
end $function$;

create or replace function public.cliente_comentar_tarefa(p_token text, p_tarefa uuid, p_texto text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare c clientes;
begin
  c := cliente_por_token(p_token);
  if c.id is null then raise exception 'link_invalido'; end if;
  if coalesce(trim(p_texto), '') = '' then raise exception 'comentario_vazio'; end if;
  if not exists (select 1 from tarefas_cliente where id = p_tarefa and cliente_id = c.id and visivel) then
    raise exception 'tarefa_nao_encontrada';
  end if;
  insert into comentarios_tarefa (tarefa_id, autor, autor_nome, texto) values (p_tarefa, 'cliente', c.nome, trim(p_texto));
  insert into notificacoes (cliente_id, tarefa_id, tipo, texto) values (c.id, p_tarefa, 'comentou_tarefa', trim(p_texto));
end $function$;

-- O que as clientes já fizeram pelo link entra no histórico do sino (sem contar como novo).
insert into notificacoes (cliente_id, demanda_id, tipo, texto, criado_em)
select d.cliente_id, c.demanda_id, case when c.texto like '%aprovou pelo link%' then 'aprovou' else 'ajuste' end, '', c.criado_em
from comentarios c join demandas d on d.id = c.demanda_id
where c.autor = 'sistema' and (c.texto like '%aprovou pelo link%' or c.texto like 'Pedido de ajuste pelo link%');
insert into notificacoes_vistas (perfil_id, visto_em) select id, now() from perfis on conflict do nothing;
