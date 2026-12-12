-- Entrada de áudio e conversa: o que a IA encontrou vira tarefa, demanda ou comentário.
-- Os dois caminhos (tela Entrada do sistema e o comando "manda pro CRM A3M" no Claude)
-- gravam uma entrada com itens e chamam aplicar_entrada(). A regra fica num lugar só.

alter table entradas
  add column origem text not null default 'sistema',      -- 'sistema' ou 'claude'
  add column titulo text not null default '',
  add column situacao text not null default 'pronta',     -- processando, pronta, aplicada, erro
  add column erro text not null default '',
  add column autor_nome text not null default '';

alter table itens_entrada
  add column demanda_id uuid references demandas (id) on delete set null,
  add column prazo date,
  add column responsavel text not null default '',
  add column descartado boolean not null default false,
  add column aplicado_em timestamptz,
  add column ordem int not null default 0;

create index if not exists entradas_cliente_idx on entradas (cliente_id, criado_em desc);
create index if not exists itens_entrada_idx on itens_entrada (entrada_id, ordem);

-- Aplica um item. Roda com as permissões de quem chama (RLS vale para a equipe logada).
create or replace function aplicar_item_entrada(p_item uuid, p_autor text default 'Entrada')
returns text language plpgsql set search_path = public as $$
declare
  i itens_entrada;
  e entradas;
  quando text;
  detalhe text;
  rotulo text;
begin
  select * into i from itens_entrada where id = p_item for update;
  if not found then raise exception 'item_nao_encontrado'; end if;
  if i.publicado or i.descartado then return 'ignorado'; end if;
  select * into e from entradas where id = i.entrada_id;
  if e.cliente_id is null then raise exception 'entrada_sem_cliente'; end if;
  if i.demanda_id is not null and not exists (select 1 from demandas where id = i.demanda_id and cliente_id = e.cliente_id) then
    raise exception 'demanda_de_outro_cliente';
  end if;

  quando := case e.tipo when 'audio' then 'áudio' when 'arquivo' then 'arquivo' else 'conversa' end
            || ' de ' || to_char(e.criado_em at time zone 'America/Sao_Paulo', 'DD/MM');
  detalhe := concat_ws(E'\n', nullif(i.meta, ''), case when i.trecho <> '' then 'Trecho: ' || i.trecho end);

  if i.tipo = 'tarefa_cliente' then
    insert into tarefas_cliente (cliente_id, titulo, detalhe, prazo, visivel, origem)
    values (e.cliente_id, i.texto, coalesce(nullif(i.meta, ''), ''), i.prazo, i.vai_para_link, quando);

  elsif i.tipo = 'tarefa_a3m' and i.demanda_id is null then
    insert into demandas (cliente_id, titulo, formato, status, entrega, brief, responsavel_externo, visivel_cliente)
    values (e.cliente_id, i.texto, 'outro', 'direcionamento_criativo', i.prazo,
            concat_ws(E'\n\n', 'Veio da ' || quando || '.', nullif(detalhe, '')),
            i.responsavel, false);

  elsif i.demanda_id is not null then
    rotulo := case i.tipo when 'tarefa_a3m' then 'Tarefa' when 'duvida' then 'Dúvida da cliente'
                          when 'decisao' then 'Decisão' else 'Tarefa da cliente' end;
    insert into comentarios (demanda_id, autor, autor_nome, texto, interno)
    values (i.demanda_id, 'equipe', p_autor,
            rotulo || ': ' || i.texto || coalesce(E'\n' || nullif(i.meta, ''), '') || E'\n(' || quando || ')',
            not i.vai_para_link);
  end if;
  -- Dúvida ou decisão sem demanda: fica registrada no histórico da entrada.

  update itens_entrada set publicado = true, aplicado_em = now() where id = i.id;
  return 'aplicado';
end $$;

create or replace function aplicar_entrada(p_entrada uuid, p_autor text default 'Entrada')
returns int language plpgsql set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from itens_entrada where entrada_id = p_entrada and not publicado and not descartado order by ordem loop
    if aplicar_item_entrada(r.id, p_autor) = 'aplicado' then n := n + 1; end if;
  end loop;
  update entradas set revisada = true, situacao = 'aplicada' where id = p_entrada;
  return n;
end $$;

revoke execute on function aplicar_item_entrada(uuid, text), aplicar_entrada(uuid, text) from public, anon;
grant execute on function aplicar_item_entrada(uuid, text), aplicar_entrada(uuid, text) to authenticated, service_role;
