-- Permissões escritas explicitamente (projetos novos do Supabase não liberam nada por padrão).
-- Equipe logada e servidor acessam as tabelas, sempre filtrados pelo RLS. Anônimo: nada.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
revoke all on all tables in schema public from anon;
grant usage on all sequences in schema public to authenticated, service_role;
grant usage on type papel_equipe, status_demanda, formato_conteudo, prioridade, tipo_midia, autor_tipo, tipo_entrada, tipo_item_entrada to authenticated, service_role;
