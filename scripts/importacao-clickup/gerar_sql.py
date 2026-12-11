# Gera o SQL de importação da Isabelle a partir dos dados lidos do ClickUp.
import re, sys
from datetime import datetime, timezone, timedelta
sys.path.insert(0, __import__('os').path.dirname(__file__))
import dados_isabelle as D

BRT = timezone(timedelta(hours=-3))
q = lambda s: "'" + str(s).replace("'", "''") + "'"
data = lambda ms: 'null' if ms is None else q(datetime.fromtimestamp(ms / 1000, BRT).date().isoformat())
quando = lambda ms: q(datetime.fromtimestamp(ms / 1000, timezone.utc).isoformat())

STATUS = {'direcionamento criativo': 'direcionamento_criativo', 'aguardando material': 'aguardando_material', 'copy': 'copy',
          'para aprovação de copy': 'aprovacao_copy', 'design': 'design', 'para aprovação': 'para_aprovacao',
          'feito': 'aprovado', 'complete': 'publicado'}
STATUS_G = {'to do': 'a_iniciar', 'a iniciar': 'a_iniciar', 'em andamento': 'em_andamento', 'aguardando cliente': 'aguardando_cliente',
            'aguardando interno': 'aguardando_interno', 'em risco': 'em_risco', 'concluído': 'concluido', 'cancelado': 'cancelado'}
MESES = ('DEZEMBRO', 'NOVEMBRO', 'JULHO')

def titulo(n):
    t = re.sub(r'^\[ISABELLE\]\s*(-\s*)*', '', n).strip()
    return re.sub(r'\s{2,}', ' ', t)

def formato(n):
    u = n.upper()
    if 'ESTÁTICO' in u: return 'post'
    if 'ROTEIRO' in u or 'CATALOGO' in u or titulo(n).upper() in MESES: return 'outro'
    return 'reels'

def visivel(n):
    u = titulo(n).upper()
    return not (u in MESES or 'ROTEIRO' in u)

out = ["begin;",
       "-- cliente",
       "create temp table _c on commit drop as select id from clientes where nome = 'Isabelle Venite';",
       "-- 1. tira os dados de teste (demandas sem origem no ClickUp, tarefas de exemplo, onboarding padrão)",
       "delete from demandas where cliente_id = (select id from _c) and clickup_id is null;",
       "delete from tarefas_cliente where cliente_id = (select id from _c);",
       "delete from itens_gestao where cliente_id = (select id from _c) and clickup_id is null;",
       "-- 2. demandas"]
for (cid, nome, st, resp, due, tags) in D.DEMANDAS:
    cru, edit, ref = D.LINKS.get(cid, ('', '', ''))
    brief = D.DESCRICOES.get(cid, '')
    tg = "'{alteracao}'" if 'alteração' in tags else "'{}'"
    out.append(
        "insert into demandas (cliente_id, clickup_id, titulo, formato, status, prioridade, entrega, brief, link_cru, link_editado, referencia, tags, visivel_cliente, responsavel_externo) values "
        f"((select id from _c), {q(cid)}, {q(titulo(nome))}, '{formato(nome)}', '{STATUS[st]}', 'media', {data(due)}, {q(brief)}, {q(cru)}, {q(edit)}, {q(ref)}, {tg}, {str(visivel(nome)).lower()}, {q(', '.join(resp))}) "
        "on conflict (clickup_id) do update set titulo = excluded.titulo, status = excluded.status, entrega = excluded.entrega, brief = excluded.brief, "
        "link_cru = excluded.link_cru, link_editado = excluded.link_editado, referencia = excluded.referencia, tags = excluded.tags, responsavel_externo = excluded.responsavel_externo;")
out.append("-- 3. histórico: comentários do ClickUp (internos) e registro da importação")
for (cmid, tid, autor, ms, texto) in D.COMENTARIOS:
    out.append("insert into comentarios (demanda_id, clickup_id, autor, autor_nome, texto, interno, criado_em) "
               f"select id, {q(cmid)}, 'equipe', {q(autor)}, {q(texto)}, true, {quando(ms)} from demandas where clickup_id = {q(tid)} on conflict (clickup_id) do nothing;")
out.append("insert into comentarios (demanda_id, autor, autor_nome, texto, interno) "
           "select d.id, 'sistema', 'Sistema', 'Importado do ClickUp: https://app.clickup.com/t/' || d.clickup_id, true from demandas d "
           "where d.cliente_id = (select id from _c) and d.clickup_id is not null "
           "and not exists (select 1 from comentarios c where c.demanda_id = d.id and c.texto like 'Importado do ClickUp%');")
out.append("-- 4. gestão do cliente")
def categoria(cid, pai):
    raiz = pai or cid
    return 'documentacao' if raiz == '86ak3vfpv' else 'acompanhamento' if raiz == '86ak3vfnk' else 'trilha'
for fase in (None, 'filhos'):
    for (cid, nome, st, resp, due, pai) in D.GESTAO:
        if (fase is None) != (pai is None): continue
        pai_sql = 'null' if pai is None else f"(select id from itens_gestao where clickup_id = {q(pai)})"
        out.append("insert into itens_gestao (cliente_id, clickup_id, categoria, titulo, nota, prazo, status, responsavel_externo, pai_id) values "
                   f"((select id from _c), {q(cid)}, '{categoria(cid, pai)}', {q(nome)}, {q(D.NOTAS_GESTAO.get(cid, ''))}, {data(due)}, '{STATUS_G[st]}', {q(', '.join(resp))}, {pai_sql}) "
                   "on conflict (clickup_id) do update set titulo = excluded.titulo, status = excluded.status, prazo = excluded.prazo, responsavel_externo = excluded.responsavel_externo;")
out.append("commit;")
open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'importar_isabelle.sql'), 'w').write('\n'.join(out) + '\n')
print(len(out), 'linhas', sum(len(l) for l in out), 'bytes')
