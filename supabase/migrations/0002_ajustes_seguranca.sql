-- Ajustes apontados pelo verificador de segurança do Supabase.
alter function tocar_atualizado() set search_path = public;
-- "É da equipe?" só faz sentido para quem está logado (as regras de acesso usam).
revoke execute on function eh_equipe() from public, anon;
grant execute on function eh_equipe() to authenticated;
