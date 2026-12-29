-- "Pronto para postar": para clientes que postam o próprio conteúdo, o link mostra o que ela aprovou
-- com o arquivo para baixar (vídeo e pasta do Drive) e a legenda para copiar.
-- Desligado por padrão: só aparece para quem a equipe ligar na Gestão do cliente.
alter table clientes add column if not exists downloads_no_link boolean not null default false;
