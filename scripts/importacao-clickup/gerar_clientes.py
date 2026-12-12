# Importa as demandas dos clientes ativos (Espaço das demandas do ClickUp, lido em 11/12/2026).
# Entrada: dados/<cliente>.txt, uma tarefa por linha: "id status responsaveis entrega tags|nome".
#   status: F feito, C complete, cp copy, d design, pa para aprovação, pac aprovação de copy,
#           am aguardando material, dc direcionamento criativo
#   responsaveis: M Marjory, E Emilly, P Pedro, N Naty, A Arthur, X A3M, T Tarsila (vírgula; - nenhum)
#   entrega: milissegundos / 100000 (- sem data). tags: a = alteração.
import os, re, sys
from collections import Counter
from datetime import datetime, timezone, timedelta

AQUI = os.path.dirname(os.path.abspath(__file__))
BRT = timezone(timedelta(hours=-3))
q = lambda s: "'" + str(s).replace("'", "''") + "'"

CLIENTES = [  # arquivo, nome no sistema, apelido no padrão de nome
    ('foz', 'Foz Falls Turismo', 'FOZ FALLS'),
    ('guayi', 'Guayí Travel', 'GUAYÍ'),
    ('top', 'Top Fishing', 'TOP FISHING'),
    ('country', 'Country Roads', 'COUNTRY ROADS'),
]
STATUS = {'F': 'aprovado', 'C': 'publicado', 'cp': 'copy', 'd': 'design', 'pa': 'para_aprovacao',
          'pac': 'aprovacao_copy', 'am': 'aguardando_material', 'dc': 'direcionamento_criativo'}
PESSOAS = {'M': 'Marjory', 'E': 'Emilly', 'P': 'Pedro', 'N': 'Naty', 'A': 'Arthur', 'X': 'A3M', 'T': 'Tarsila'}
MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO']
SO_MESES = re.compile(r'^(%s)(\s*/\s*(%s))?$' % ('|'.join(MESES), '|'.join(MESES)))
PREFIXO = re.compile(r'^\s*(\[(FOZ FALLS?|GUAY[IÍ]|TOP FIN?SHING|COUNTRY ROADS)\]|FOZ FALLS)\s*', re.I)
OCULTAS = ('ROTEIRO', 'DIRECIONAMENTO', 'COPIES', 'PAUTA QUENTE', 'CALENDÁRIO')

def limpar(nome):
    t = PREFIXO.sub('', nome).strip()
    t = re.sub(r'^-\s*', '', t).strip()
    return re.sub(r'\s{2,}', ' ', t)

# Mês do post: a data de publicação escrita no nome; sem ela, o lote de dezembro; por fim, a entrega.
def mes_de(cid, due, resto):
    m = re.search(r'\b\d{2}/(\d{2})\b', resto)
    if m and 1 <= int(m.group(1)) <= 12: return MESES[int(m.group(1)) - 1]
    if cid.startswith('17tqamfc'): return 'DEZEMBRO'
    if due: return MESES[datetime.fromtimestamp(due / 1000, BRT).month - 1]
    return ''

def rotulo_de(resto):
    u = resto.upper()
    sem_stories = re.sub(r'\s*-\s*STORIES$', '', u)
    if SO_MESES.match(sem_stories):
        return ('CALENDÁRIO STORIES' if u.endswith('STORIES') else 'CALENDÁRIO'), sem_stories.replace(' ', '')
    if u.startswith('E-MAIL MARKETING'):
        return 'CALENDÁRIO E-MAIL', u.replace('E-MAIL MARKETING', '').strip()
    for chave, nome in (('POST', 'POST'), ('STORIES', 'STORIES'), ('STORY', 'STORIES'), ('CRIATIVO', 'CRIATIVO'), ('E-MAIL', 'E-MAIL')):
        m = re.match(rf'{chave}\s*(\d+)\b', u)
        if m: return f'{nome} {int(m.group(1)):02d}', None
    t = re.sub(r'\s*\[[^\]]*\]', '', u)
    t = re.sub(r'^\d{2}/\d{2}\s*-\s*', '', t)
    t = re.sub(r'\s*-\s*(--/--|\d{2}/\d{2})\s*$', '', t).strip(' -')
    return (t or 'SEM NOME'), None

def formato(u):
    if 'STORIES' in u or 'STORY' in u: return 'stories'
    if 'CARROSSEL' in u: return 'carrossel'
    if any(k in u for k in ('E-MAIL', 'ROTEIRO', 'DESTAQUE', 'CAPAS', 'BANNER', 'COPIES', 'DIRECIONAMENTO', 'PAUTA', 'CALENDÁRIO')): return 'outro'
    if 'FEED' in u or 'FOTO' in u or 'ESTÁTICO' in u: return 'post'
    return 'reels'

out = ['begin;']
for arq, nome_cli, apelido in CLIENTES:
    out.append(f"insert into clientes (nome, apelido) select {q(nome_cli)}, {q(apelido)} where not exists (select 1 from clientes where nome = {q(nome_cli)});")
    linhas = [l.rstrip('\n') for l in open(os.path.join(AQUI, 'dados', f'{arq}.txt'), encoding='utf-8') if l.strip()]
    itens = []
    for l in linhas:
        cab, nome = l.split('|', 1)
        cid, st, resp, due, tags = cab.split()
        due_ms = None if due == '-' else int(due) * 100000
        resto = limpar(nome)
        rotulo, mes_fixo = rotulo_de(resto)
        mes = mes_fixo or mes_de(cid, due_ms, resto)
        itens.append(dict(cid=cid, st=st, resp=resp, due=due_ms, alt=tags == 'a', nome=nome.strip(), resto=resto, rotulo=rotulo, mes=mes))
    # Títulos repetidos no mesmo cliente ganham o que os diferencia (data ou semana do nome).
    conta = Counter((i['rotulo'], i['mes']) for i in itens)
    for i in itens:
        if conta[(i['rotulo'], i['mes'])] > 1:
            extra = re.search(r'SEMANA\s*\d+|\d{2}/\d{2}(\s*A\s*\d{2}/\d{2})?', i['resto'].upper())
            if extra: i['rotulo'] += ' ' + extra.group(0)
    conta = Counter((i['rotulo'], i['mes']) for i in itens)
    for i in itens:
        mes = f" [{i['mes']}]" if i['mes'] else ''
        titulo = f"[{i['rotulo']}] [{apelido}]{mes}"
        brief = '' if i['resto'].upper() in ('', i['rotulo'], i['mes']) else f"Nome no ClickUp: {i['resto']}"
        entrega = 'null' if i['due'] is None else q(datetime.fromtimestamp(i['due'] / 1000, BRT).date().isoformat())
        resp = ', '.join(PESSOAS[x] for x in i['resp'].split(',') if x in PESSOAS)
        u = i['rotulo'] + ' ' + i['resto'].upper()
        visivel = not any(k in u for k in OCULTAS)
        out.append(
            "insert into demandas (cliente_id, clickup_id, titulo, formato, status, prioridade, entrega, brief, tags, visivel_cliente, responsavel_externo) values "
            f"((select id from clientes where nome = {q(nome_cli)}), {q(i['cid'])}, {q(titulo)}, '{formato(u)}', '{STATUS[i['st']]}', 'media', {entrega}, {q(brief)}, "
            f"{q('{alteracao}' if i['alt'] else '{}')}, {str(visivel).lower()}, {q(resp)}) "
            "on conflict (clickup_id) do update set titulo = excluded.titulo, status = excluded.status, entrega = excluded.entrega, "
            "tags = excluded.tags, responsavel_externo = excluded.responsavel_externo;")
    dup = sum(n - 1 for n in conta.values() if n > 1)
    print(f'{nome_cli}: {len(itens)} demandas, {dup} títulos ainda repetidos', file=sys.stderr)
out.append("insert into comentarios (demanda_id, autor, autor_nome, texto, interno) "
           "select d.id, 'sistema', 'Sistema', 'Importado do ClickUp: https://app.clickup.com/t/' || d.clickup_id, true from demandas d "
           "where d.clickup_id is not null and not exists (select 1 from comentarios c where c.demanda_id = d.id and c.texto like 'Importado do ClickUp%');")
out.append('commit;')
sys.stdout.write('\n'.join(out) + '\n')
