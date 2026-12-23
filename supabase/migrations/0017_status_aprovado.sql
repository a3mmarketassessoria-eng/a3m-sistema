-- Novo status "Aprovado": a cliente aprovou pelo link e a peça ainda não foi agendada.
-- Fica entre "Para aprovação" e "Feito" (o valor antigo 'aprovado' continua sendo o Feito).
alter type status_demanda add value if not exists 'aprovado_cliente' before 'aprovado';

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
    update demandas set status = 'aprovado_cliente' where id = d.id;
    if coalesce(trim(p_texto), '') <> '' then
      insert into comentarios (demanda_id, autor, autor_nome, texto) values (d.id, 'cliente', c.nome, trim(p_texto));
    end if;
    insert into comentarios (demanda_id, autor, autor_nome, texto, interno)
      values (d.id, 'sistema', 'Sistema', c.nome || ' aprovou pelo link.', true);
    insert into notificacoes (cliente_id, demanda_id, tipo, texto) values (c.id, d.id, 'aprovou', coalesce(trim(p_texto), ''));
    return 'aprovado_cliente';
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
