---
name: manda-pro-crm-a3m
description: Lança no CRM da A3M o que saiu de um áudio, reunião ou conversa de cliente, e organiza as entradas guardadas no sistema. Use quando pedirem "manda pro CRM A3M", "organiza as entradas pendentes", "joga no CRM" ou parecido.
---

# Manda pro CRM A3M

Transforma um áudio, uma transcrição de reunião ou uma conversa de WhatsApp de cliente em itens no sistema da A3M (https://a3m-sistema.vercel.app): tarefas da cliente, tarefas da equipe, dúvidas e decisões. Nada é gravado sem a confirmação de quem pediu.

Há dois pontos de partida:
- **Material aqui no chat** ("manda pro CRM A3M"): siga do passo 1 ao 7.
- **Entradas guardadas no sistema** ("organiza as entradas pendentes"): a equipe colou a conversa na tela Entrada e ela ficou aguardando. Siga a seção "Entradas pendentes" no fim.

O sistema usa o banco Supabase do projeto `grfscxkrowrrhyffrwse`. Todas as consultas abaixo rodam com a ferramenta de SQL do conector do Supabase (execute_sql). Se o conector do Supabase não estiver disponível, diga que é preciso conectá-lo e pare.

## 1. Pegar o material

- Texto colado ou arquivo .txt: use como está.
- PDF ou documento de transcrição: leia o texto.
- Áudio: se houver um shell com Python, transcreva localmente (por exemplo com whisper, idioma pt) e marque cada trecho com o tempo [mm:ss]. Se não der para transcrever aqui, peça a transcrição em texto.

## 2. Descobrir o cliente

```sql
select id, nome, apelido from clientes where ativo order by nome;
```

Use o cliente que a pessoa disse. Se ela não disse, deduza pelo material e confirme junto com os itens. Se houver dúvida entre dois, pergunte.

## 3. Buscar o contexto do cliente

```sql
select row_number() over (order by entrega nulls last) as n, id, titulo, status
from demandas where cliente_id = '<CLIENTE_ID>' and status <> 'publicado'
order by entrega nulls last limit 60;

select nome from perfis
union select distinct responsavel_externo from demandas where responsavel_externo <> '';
```

Chame as demandas de D1, D2... na ordem de `n`, só para você se orientar.

## 4. Organizar (mesma regra da tela Entrada do sistema)

Cada item é de um destes tipos:
- `tarefa_cliente`: algo que a cliente precisa fazer, mandar, gravar ou decidir. Vai para o link: sim.
- `tarefa_a3m`: algo que a equipe da A3M precisa fazer. Vai para o link: nunca.
- `duvida`: pergunta da cliente que a equipe precisa responder. Em meta, "Resposta sugerida: ..." quando o material der a resposta. Vai para o link: não.
- `decisao`: algo que ficou combinado. Vai para o link: não, a não ser que a cliente precise ver registrado.

Regras:
1. Só o que está no material. Não invente tarefa, prazo nem responsável.
2. Estratégia interna nunca vai para o link: trends, falta de captação, avaliação sobre a cliente, preço, problemas da equipe, outros clientes.
3. Se o item for sobre uma demanda da lista, ligue a ela. Se não tiver certeza, não ligue.
4. Prazo em AAAA-MM-DD só quando foi dito. Converta "sexta", "amanhã" a partir de hoje, no fuso de São Paulo.
5. Responsável só quando foi dito ou é óbvio pelo papel.
6. Trecho: o tempo [mm:ss] de onde saiu, ou uma citação curta de até 12 palavras.
7. Texto: frase curta no imperativo, português do Brasil, sem travessão.
8. Junte repetições.

## 5. Confirmar antes de gravar

Mostre ao usuário, sem gravar nada:
- cliente;
- resumo em duas ou três frases;
- uma tabela com: nº, tipo, item, detalhe, responsável, prazo, demanda ligada, vai para o link (sim ou não).

Pergunte: "Confirma que eu lanço esses itens no CRM da A3M?" Aceite ajustes ("tira o 3", "o 2 vai para o link") e mostre de novo se mudar algo. Só siga com um sim claro.

## 6. Gravar e aplicar

Em uma única chamada, com os textos entre `$q$ ... $q$` para não quebrar com aspas:

```sql
with e as (
  insert into entradas (cliente_id, tipo, conteudo, resumo, titulo, origem, autor_nome, situacao)
  values ('<CLIENTE_ID>', '<audio|arquivo|conversa>', $q$<material ou transcrição>$q$, $q$<resumo>$q$,
          $q$<rótulo curto, até 6 palavras>$q$, 'claude', $q$<nome de quem pediu, ou Claude>$q$, 'pronta')
  returning id
), i as (
  insert into itens_entrada (entrada_id, tipo, texto, meta, trecho, prazo, responsavel, demanda_id, vai_para_link, ordem)
  select e.id, v.tipo::tipo_item_entrada, v.texto, v.meta, v.trecho, v.prazo::date, v.responsavel, v.demanda_id::uuid, v.link, v.ordem
  from e, (values
    ('tarefa_cliente', $q$Mandar 6 fotos do espaço$q$, '', $q$[00:41]$q$, '2026-12-18', '', null, true, 1)
    -- uma linha por item confirmado; prazo e demanda_id podem ser null
  ) as v(tipo, texto, meta, trecho, prazo, responsavel, demanda_id, link, ordem)
  returning entrada_id
)
select distinct entrada_id from i;
```

Depois:

```sql
select aplicar_entrada('<ENTRADA_ID>', $q$<nome de quem pediu, ou Claude>$q$);
```

Campos vazios vão como `''` (nunca `$q$$q$`). `tarefa_a3m` sempre com vai_para_link = false.

## 7. Responder

Diga em poucas linhas o que entrou e onde:
- tarefas da cliente: aba Gestão do cliente e, as marcadas, no link dela;
- tarefas da A3M: quadro de Operação, como demanda nova, ou comentário interno na demanda ligada;
- dúvidas e decisões: registradas na entrada e, se ligadas a uma demanda, como comentário no card.

Termine com o endereço da entrada: https://a3m-sistema.vercel.app/app/entrada/<ENTRADA_ID>

Se o material tiver tarefa da cliente marcada para o link, sugira avisar a cliente no WhatsApp que o link foi atualizado.

## Entradas pendentes

1. Liste o que está aguardando:

```sql
select e.id, e.cliente_id, c.nome as cliente, e.tipo, e.autor_nome, e.criado_em, length(e.conteudo) as tamanho
from entradas e join clientes c on c.id = e.cliente_id
where e.situacao = 'aguardando' order by e.criado_em;
```

Se não houver nenhuma, diga isso e pare. Se houver várias, diga quantas e de quais clientes, e trate uma por vez.

2. Para cada uma, leia o material com `select conteudo from entradas where id = '<ENTRADA_ID>';` e siga os passos 3, 4 e 5 com o cliente dela.

3. Confirmado, grave os itens na própria entrada (sem criar outra):

```sql
update entradas set titulo = $q$<rótulo curto>$q$, resumo = $q$<resumo>$q$, situacao = 'pronta' where id = '<ENTRADA_ID>';

insert into itens_entrada (entrada_id, tipo, texto, meta, trecho, prazo, responsavel, demanda_id, vai_para_link, ordem)
select '<ENTRADA_ID>', v.tipo::tipo_item_entrada, v.texto, v.meta, v.trecho, v.prazo::date, v.responsavel, v.demanda_id::uuid, v.link, v.ordem
from (values
  ('tarefa_cliente', $q$Mandar 6 fotos do espaço$q$, '', $q$[00:41]$q$, '2026-12-18', '', null, true, 1)
) as v(tipo, texto, meta, trecho, prazo, responsavel, demanda_id, link, ordem);

select aplicar_entrada('<ENTRADA_ID>', $q$<nome de quem pediu, ou Claude>$q$);
```

Se a pessoa preferir conferir no sistema antes de lançar, pule o `aplicar_entrada`: a entrada fica "Para revisar" e alguém aplica pela tela.

4. Responda como no passo 7, com o endereço de cada entrada.
