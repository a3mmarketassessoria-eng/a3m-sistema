-- Importação e espelho do ClickUp.
-- clickup_id: evita duplicar e liga cada item à tarefa de origem.
-- responsavel_externo: nome do responsável no ClickUp enquanto a pessoa não tem login aqui.
-- pai_id + categoria 'trilha': etapas do Método Trilha com Estratégia / Implementação / Validação dentro.
alter table demandas add column if not exists clickup_id text unique;
alter table demandas add column if not exists responsavel_externo text not null default '';
alter table comentarios add column if not exists clickup_id text unique;
alter table itens_gestao add column if not exists clickup_id text unique;
alter table itens_gestao add column if not exists responsavel_externo text not null default '';
alter table itens_gestao add column if not exists pai_id uuid references itens_gestao (id) on delete cascade;
alter type categoria_gestao add value if not exists 'trilha';
