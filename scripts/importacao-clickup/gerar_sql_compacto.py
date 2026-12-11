# Mesma importação, em formato compacto (um insert por tabela), para rodar direto no Supabase.
import sys
sys.path.insert(0, __import__('os').path.dirname(__file__))
import dados_isabelle as D
from gerar_sql import q, data, quando, STATUS, STATUS_G, titulo, formato, visivel, categoria

dem = ',\n'.join(
    f"({q(cid)},{q(titulo(n))},'{formato(n)}','{STATUS[st]}',{data(due)},{q(D.DESCRICOES.get(cid,''))},{q(D.LINKS.get(cid,('','',''))[0])},{q(D.LINKS.get(cid,('','',''))[1])},{q(D.LINKS.get(cid,('','',''))[2])},{'true' if 'alteração' in tg else 'false'},{str(visivel(n)).lower()},{q(', '.join(r))})"
    for (cid, n, st, r, due, tg) in D.DEMANDAS)
com = ',\n'.join(f"({q(c)},{q(t)},{q(a)},{q(x)},{quando(ms)})" for (c, t, a, ms, x) in D.COMENTARIOS)
ges = lambda filhos: ',\n'.join(
    f"({q(cid)},'{categoria(cid,pai)}',{q(n)},{q(D.NOTAS_GESTAO.get(cid,''))},{data(due)},'{STATUS_G[st]}',{q(', '.join(r))},{q(pai) if pai else 'null'})"
    for (cid, n, st, r, due, pai) in D.GESTAO if (pai is not None) == filhos)

sql = f"""begin;
create temp table _c on commit drop as select id from clientes where nome = 'Isabelle Venite';
delete from demandas where cliente_id = (select id from _c) and clickup_id is null;
delete from tarefas_cliente where cliente_id = (select id from _c);
delete from itens_gestao where cliente_id = (select id from _c) and clickup_id is null;
insert into demandas (cliente_id, clickup_id, titulo, formato, status, prioridade, entrega, brief, link_cru, link_editado, referencia, tags, visivel_cliente, responsavel_externo)
select (select id from _c), v.cid, v.t, v.f::formato_conteudo, v.s::status_demanda, 'media', v.e::date, v.b, v.cru, v.ed, v.ref, case when v.alt then '{{alteracao}}'::text[] else '{{}}'::text[] end, v.vis, v.r
from (values
{dem}
) as v(cid, t, f, s, e, b, cru, ed, ref, alt, vis, r)
on conflict (clickup_id) do update set titulo = excluded.titulo, status = excluded.status, entrega = excluded.entrega, brief = excluded.brief, link_cru = excluded.link_cru, link_editado = excluded.link_editado, referencia = excluded.referencia, tags = excluded.tags, responsavel_externo = excluded.responsavel_externo;
insert into comentarios (demanda_id, clickup_id, autor, autor_nome, texto, interno, criado_em)
select d.id, v.cm, 'equipe', v.a, v.x, true, v.w::timestamptz from (values
{com}
) as v(cm, tid, a, x, w) join demandas d on d.clickup_id = v.tid
on conflict (clickup_id) do nothing;
insert into comentarios (demanda_id, autor, autor_nome, texto, interno)
select d.id, 'sistema', 'Sistema', 'Importado do ClickUp: https://app.clickup.com/t/' || d.clickup_id, true from demandas d
where d.cliente_id = (select id from _c) and d.clickup_id is not null
and not exists (select 1 from comentarios c where c.demanda_id = d.id and c.texto like 'Importado do ClickUp%');
insert into itens_gestao (cliente_id, clickup_id, categoria, titulo, nota, prazo, status, responsavel_externo, pai_id)
select (select id from _c), v.cid, v.cat::categoria_gestao, v.t, v.n, v.p::date, v.s::status_gestao, v.r, null from (values
{ges(False)}
) as v(cid, cat, t, n, p, s, r, pai)
on conflict (clickup_id) do update set titulo = excluded.titulo, status = excluded.status, prazo = excluded.prazo, responsavel_externo = excluded.responsavel_externo;
insert into itens_gestao (cliente_id, clickup_id, categoria, titulo, nota, prazo, status, responsavel_externo, pai_id)
select (select id from _c), v.cid, v.cat::categoria_gestao, v.t, v.n, v.p::date, v.s::status_gestao, v.r, (select id from itens_gestao where clickup_id = v.pai) from (values
{ges(True)}
) as v(cid, cat, t, n, p, s, r, pai)
on conflict (clickup_id) do update set titulo = excluded.titulo, status = excluded.status, prazo = excluded.prazo, responsavel_externo = excluded.responsavel_externo, pai_id = excluded.pai_id;
commit;
"""
open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'importar_compacto.sql'), 'w').write(sql)
print(len(sql), 'bytes')
