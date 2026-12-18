-- O status da fase passa a ser o farol do diagnóstico mensal (verde, amarelo, vermelho ou sem dado),
-- com a leitura que justifica a cor e o ciclo em que foi medido. A fase pode mudar de cor a cada mês.
alter table fases_cliente add column if not exists farol text not null default 'sem_dado'
  check (farol in ('verde', 'amarelo', 'vermelho', 'sem_dado'));
alter table fases_cliente add column if not exists leitura text not null default '';
alter table fases_cliente add column if not exists ciclo text not null default '';
alter table fases_cliente drop column if exists status;
