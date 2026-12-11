-- Capa própria da demanda (independente do vídeo), identidade A3M como padrão do link
-- e fim do formato "arte" (vira "outro").
alter table demandas add column if not exists capa_caminho text;

alter table clientes alter column cor_fundo set default '#F3F4EE';
alter table clientes alter column cor_texto set default '#0A2516';
alter table clientes alter column cor_destaque set default '#617157';
update clientes set cor_fundo = '#F3F4EE', cor_texto = '#0A2516', cor_destaque = '#617157'
 where cor_fundo = '#F7F1EB' and cor_texto = '#3A2A23' and cor_destaque = '#A65F44';

update demandas set formato = 'outro' where formato = 'arte';
