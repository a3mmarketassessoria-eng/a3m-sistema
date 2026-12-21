-- Equipe faz tudo no CRM; só admin mexe em logins/perfis e apaga clientes.
create or replace function eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and papel = 'admin');
$$;
revoke execute on function eh_admin() from public, anon;
grant execute on function eh_admin() to authenticated;

drop policy equipe_total on perfis;
create policy equipe_le on perfis for select to authenticated using (eh_equipe());
create policy admin_insere on perfis for insert to authenticated with check (eh_admin());
create policy admin_altera on perfis for update to authenticated using (eh_admin()) with check (eh_admin());
create policy admin_apaga on perfis for delete to authenticated using (eh_admin());

drop policy equipe_total on clientes;
create policy equipe_le on clientes for select to authenticated using (eh_equipe());
create policy equipe_insere on clientes for insert to authenticated with check (eh_equipe());
create policy equipe_altera on clientes for update to authenticated using (eh_equipe()) with check (eh_equipe());
create policy admin_apaga on clientes for delete to authenticated using (eh_admin());
