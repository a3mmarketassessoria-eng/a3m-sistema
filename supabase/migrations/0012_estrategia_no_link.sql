-- Estratégia e calendário no link da cliente.
-- clientes.estrategia: texto em markdown que a cliente lê no link. O que vem antes de uma linha
-- com --- fica sempre aberto; o resto fica em "Ver a estratégia completa".
-- demandas.tema: o nome do conteúdo como a cliente entende, usado no link no lugar do título interno.
alter table clientes add column if not exists estrategia text not null default '';
alter table demandas add column if not exists tema text not null default '';
