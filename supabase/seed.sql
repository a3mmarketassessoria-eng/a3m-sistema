-- Dados de exemplo da cliente-piloto. Rode depois da migração (SQL Editor do Supabase).
-- Paleta da Isabelle é provisória até chegar o brand kit dela.
with c as (
  insert into clientes (nome, cor_fundo, cor_texto, cor_destaque, fase_trilha)
  values ('Isabelle Venite', '#F3F4EE', '#0A2516', '#617157', 'Presença')
  returning id
), t as (
  insert into tarefas_cliente (cliente_id, titulo, prazo, origem)
  select id, x.titulo, x.prazo::date, x.origem from c,
  (values ('Mandar 6 fotos do espaço de atendimento', current_date + 2, 'pedido na reunião'),
          ('Gravar 2 vídeos de bastidores da sessão', current_date + 5, ''),
          ('Confirmar os horários de atendimento de janeiro', current_date + 6, 'dúvida do áudio')) as x(titulo, prazo, origem)
  returning 1
), m as (
  insert into mensagens_prontas (cliente_id, contexto, texto)
  select id, 'Para as clientes do plano mensal · WhatsApp',
         'Oi, [NOME]! Separei a agenda de janeiro e quis te avisar antes de abrir pra todo mundo. Quer que eu já guarde o seu horário de sempre?'
  from c returning 1
)
insert into demandas (cliente_id, titulo, formato, status, prioridade, entrega, legenda, brief)
select id, x.titulo, x.formato::formato_conteudo, x.status::status_demanda, x.prio::prioridade, x.entrega::date, x.legenda, x.brief from c,
(values
  ('Sua lombar pede pausa antes de pedir socorro', 'reels', 'para_aprovacao', 'alta', current_date + 1,
   E'Tem dor que avisa antes de chegar. Ela aparece como um peso no fim do dia, uma vontade de esticar as costas na cadeira.\nAgende sua avaliação pelo WhatsApp.', 'Reels de 40s com trecho da sessão gravada na terça.'),
  ('3 sinais de que seu corpo está trabalhando no limite', 'carrossel', 'para_aprovacao', 'alta', current_date + 3, '', 'Carrossel de 5 telas para quem trabalha sentada.'),
  ('Rotina de quem treina e trabalha sentada', 'reels', 'design', 'media', current_date + 6, '', ''),
  ('Carrossel de fim de ano', 'carrossel', 'copy', 'media', current_date + 10, '', ''),
  ('Stories da semana do Natal', 'stories', 'direcionamento_criativo', 'media', current_date + 8, '', ''),
  ('Respondendo: massagem dói?', 'reels', 'publicado', 'baixa', current_date - 5, '', ''),
  ('Enquete: qual horário você prefere', 'stories', 'aprovado', 'baixa', current_date - 1, '', '')
) as x(titulo, formato, status, prio, entrega, legenda, brief);

-- Mostra o endereço do link da cliente (troque o domínio pelo do sistema)
select nome, '/c/' || link_token as link_da_cliente from clientes;
