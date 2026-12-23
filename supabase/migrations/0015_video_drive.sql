-- Vídeo pelo link do Drive: o plano gratuito do Supabase só aceita arquivos de até 50 MB.
alter table demandas add column if not exists video_drive text not null default '';
