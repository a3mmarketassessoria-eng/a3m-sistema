\set ON_ERROR_STOP on
grant execute on function auth.uid() to authenticated;

insert into auth.users values ('00000000-0000-0000-0000-00000000000e', 'emilly@a3m');
insert into perfis (id, nome) values ('00000000-0000-0000-0000-00000000000e', 'Emilly');
insert into clientes (id, nome, link_token) values ('00000000-0000-0000-0000-0000000000c1', 'Isabelle Venite', 'tok-isabelle');
insert into clientes (id, nome, link_token) values ('00000000-0000-0000-0000-0000000000c2', 'Guayí', 'tok-guayi');
insert into demandas (id, cliente_id, titulo, status) values
 ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000c1','Reels lombar','para_aprovacao'),
 ('00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000c1','Carrossel 3 sinais','para_aprovacao'),
 ('00000000-0000-0000-0000-0000000000d3','00000000-0000-0000-0000-0000000000c2','Post Guayí','para_aprovacao');
insert into tarefas_cliente (id, cliente_id, titulo) values ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000c1','Mandar fotos');

set role service_role;
-- 1. aprovar
select cliente_responder('tok-isabelle','00000000-0000-0000-0000-0000000000d1','aprovar') = 'aprovado' as aprovou;
-- 2. ajuste: volta para design com tag e comentário
select cliente_responder('tok-isabelle','00000000-0000-0000-0000-0000000000d2','ajuste','Troca a última tela') = 'design' as voltou_design;
reset role;
do $$ declare d demandas; n int; begin
  select * into d from demandas where id='00000000-0000-0000-0000-0000000000d2';
  assert d.status='design' and d.tags='{alteracao}', 'ajuste deveria voltar para design com tag';
  select count(*) into n from comentarios where demanda_id=d.id and autor='cliente' and texto='Troca a última tela';
  assert n=1, 'comentário da cliente deveria existir';
  select count(*) into n from comentarios where demanda_id=d.id and autor='sistema' and interno;
  assert n=1, 'registro interno do sistema';
end $$;
-- 3. mesma demanda de novo: não está mais para aprovação
set role service_role;
do $$ begin
  perform cliente_responder('tok-isabelle','00000000-0000-0000-0000-0000000000d2','aprovar');
  raise exception 'deveria falhar';
exception when others then assert sqlerrm='demanda_nao_esta_para_aprovacao', sqlerrm; end $$;
-- 4. token de outra cliente não mexe na demanda da Isabelle
do $$ begin
  perform cliente_responder('tok-guayi','00000000-0000-0000-0000-0000000000d1','aprovar');
  raise exception 'deveria falhar';
exception when others then assert sqlerrm='demanda_nao_encontrada', sqlerrm; end $$;
-- 5. ajuste sem comentário é recusado
do $$ begin
  perform cliente_responder('tok-guayi','00000000-0000-0000-0000-0000000000d3','ajuste','  ');
  raise exception 'deveria falhar';
exception when others then assert sqlerrm='ajuste_sem_comentario', sqlerrm; end $$;
-- 6. token inválido / link desativado
reset role; update clientes set link_ativo=false where id='00000000-0000-0000-0000-0000000000c2'; set role service_role;
do $$ begin
  perform cliente_responder('tok-guayi','00000000-0000-0000-0000-0000000000d3','aprovar');
  raise exception 'deveria falhar';
exception when others then assert sqlerrm='link_invalido', sqlerrm; end $$;
-- 7. tarefa da cliente
select cliente_marcar_tarefa('tok-isabelle','00000000-0000-0000-0000-0000000000a1', true);
select cliente_comentar_tarefa('tok-isabelle','00000000-0000-0000-0000-0000000000a1', 'Mando amanhã');
reset role;
do $$ begin assert (select feita from tarefas_cliente where id='00000000-0000-0000-0000-0000000000a1'); end $$;
-- 8. RLS: anônimo e logado sem perfil não veem nada; equipe vê tudo
set role anon;
do $$ begin perform count(*) from demandas; raise exception 'anon não deveria ler demandas';
exception when insufficient_privilege then null; end $$;
do $$ begin perform count(*) from clientes; raise exception 'anon não deveria ler clientes';
exception when insufficient_privilege then null; end $$;
do $$ begin insert into demandas (cliente_id, titulo) values ('00000000-0000-0000-0000-0000000000c1','x'); raise exception 'anon não deveria inserir';
exception when insufficient_privilege then null; end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
do $$ begin assert (select count(*) from demandas)=0, 'sem perfil não vê'; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
do $$ begin assert (select count(*) from demandas)=3, 'equipe vê tudo'; end $$;
-- 9. anon/autenticado não executam as funções do link direto
reset role; set role anon;
do $$ begin perform cliente_responder('tok-isabelle','00000000-0000-0000-0000-0000000000d1','aprovar'); raise exception 'anon não deveria executar';
exception when insufficient_privilege then null; end $$;
do $$ begin perform cliente_por_token('tok-isabelle'); raise exception 'anon não deveria descobrir cliente';
exception when insufficient_privilege then null; end $$;
reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ff';
do $$ begin perform cliente_marcar_tarefa('tok-isabelle','00000000-0000-0000-0000-0000000000a1', false); raise exception 'logado sem perfil não deveria executar';
exception when insufficient_privilege then null; end $$;
reset role;
-- 10. entrada de áudio: equipe aplica os itens
reset role; set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
insert into entradas (id, cliente_id, tipo, conteudo, resumo) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000c1','audio','x','resumo');
insert into itens_entrada (entrada_id, tipo, texto, meta, vai_para_link, prazo, responsavel, ordem, demanda_id, descartado) values
 ('00000000-0000-0000-0000-0000000000e1','tarefa_cliente','Mandar fotos','até sexta',true,'2026-12-18','',1,null,false),
 ('00000000-0000-0000-0000-0000000000e1','tarefa_a3m','Atualizar bio','',false,null,'Emilly',2,null,false),
 ('00000000-0000-0000-0000-0000000000e1','decisao','CTA vai para o WhatsApp','',true,null,'',3,'00000000-0000-0000-0000-0000000000d1',false),
 ('00000000-0000-0000-0000-0000000000e1','duvida','Grava sábado?','',false,null,'',4,null,false),
 ('00000000-0000-0000-0000-0000000000e1','tarefa_a3m','Descartada','',false,null,'',5,null,true);
do $$ begin
  assert aplicar_entrada('00000000-0000-0000-0000-0000000000e1','Teste')=4, 'aplica 4';
  assert (select count(*) from tarefas_cliente where titulo='Mandar fotos' and visivel and prazo='2026-12-18')=1, 'tarefa cliente';
  assert (select count(*) from demandas where titulo='Atualizar bio' and not visivel_cliente and responsavel_externo='Emilly' and formato='outro')=1, 'demanda interna';
  assert (select count(*) from comentarios where demanda_id='00000000-0000-0000-0000-0000000000d1' and texto like 'Decisão: CTA%' and not interno)=1, 'decisão no card';
  assert (select count(*) from demandas where titulo='Descartada')=0, 'descartado não entra';
  assert aplicar_entrada('00000000-0000-0000-0000-0000000000e1','Teste')=0, 'não duplica';
  assert (select situacao from entradas where id='00000000-0000-0000-0000-0000000000e1')='aplicada';
end $$;
reset role; set role anon;
do $$ begin perform aplicar_entrada('00000000-0000-0000-0000-0000000000e1'); raise exception 'anon não deveria aplicar';
exception when insufficient_privilege then null; end $$;
reset role;
select 'TODOS OS TESTES PASSARAM' as resultado;
