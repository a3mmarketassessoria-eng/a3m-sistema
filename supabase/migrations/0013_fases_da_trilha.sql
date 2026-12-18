-- Fases do Método Trilha com status próprio.
-- Cada fase tem status (a iniciar, em andamento, concluída) e um texto de objetivo que a cliente
-- lê no link. Mais de uma fase pode estar em andamento, e uma fase concluída pode ser reaberta.
create table if not exists fases_cliente (
  cliente_id uuid not null references clientes (id) on delete cascade,
  fase text not null check (fase in ('Posicionamento', 'Presença', 'Conversão', 'Retenção', 'Amplificação')),
  status text not null default 'a_iniciar' check (status in ('a_iniciar', 'em_andamento', 'concluida')),
  objetivo text not null default '',
  atualizado_em timestamptz not null default now(),
  primary key (cliente_id, fase)
);
alter table fases_cliente enable row level security;
drop policy if exists equipe_total on fases_cliente;
create policy equipe_total on fases_cliente for all to authenticated using (eh_equipe()) with check (eh_equipe());
grant select, insert, update, delete on fases_cliente to authenticated, service_role;
revoke all on fases_cliente from anon;

-- Itens da gestão podem pertencer a uma fase.
alter table itens_gestao add column if not exists fase text
  check (fase is null or fase in ('Posicionamento', 'Presença', 'Conversão', 'Retenção', 'Amplificação'));

-- Itens "Etapas do Método Trilha" vindos do ClickUp (01 - Posicionamento...) e os filhos deles.
update itens_gestao i set fase = f.fase
from (values ('posicionamento', 'Posicionamento'), ('presença', 'Presença'), ('conversão', 'Conversão'),
             ('retenção', 'Retenção'), ('amplificação', 'Amplificação')) f(chave, fase)
where i.categoria = 'trilha' and i.pai_id is null and i.fase is null and lower(i.titulo) like '%' || f.chave || '%';
update itens_gestao filho set fase = pai.fase
from itens_gestao pai
where filho.pai_id = pai.id and filho.fase is null and pai.fase is not null;

-- Status inicial de cada fase: pelo item da trilha, quando existe; senão, pela fase atual
-- (as anteriores ficam concluídas, a atual em andamento, as seguintes a iniciar).
insert into fases_cliente (cliente_id, fase, status)
select c.id, f.fase,
  coalesce(
    (select case when p.status = 'concluido' then 'concluida'
                 when p.status in ('a_iniciar', 'cancelado') then 'a_iniciar'
                 else 'em_andamento' end
       from itens_gestao p
      where p.cliente_id = c.id and p.categoria = 'trilha' and p.pai_id is null and p.fase = f.fase
      limit 1),
    case when f.ordem < coalesce(array_position(array['Posicionamento', 'Presença', 'Conversão', 'Retenção', 'Amplificação'], c.fase_trilha), 1) then 'concluida'
         when f.ordem = coalesce(array_position(array['Posicionamento', 'Presença', 'Conversão', 'Retenção', 'Amplificação'], c.fase_trilha), 1) then 'em_andamento'
         else 'a_iniciar' end)
from clientes c
cross join (values (1, 'Posicionamento'), (2, 'Presença'), (3, 'Conversão'), (4, 'Retenção'), (5, 'Amplificação')) f(ordem, fase)
on conflict (cliente_id, fase) do nothing;

-- A estratégia que ia num bloco solto do link passa a ser o objetivo da fase Presença.
update fases_cliente fc set objetivo = c.estrategia
from clientes c
where fc.cliente_id = c.id and fc.fase = 'Presença' and fc.objetivo = '' and c.estrategia <> '';
alter table clientes drop column if exists estrategia;
