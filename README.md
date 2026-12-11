# A3M · Sistema de operação e link do cliente

Substitui o ClickUp na rotina de conteúdo: o time trabalha nas demandas de cada cliente e cada cliente
tem um link próprio, no celular, onde vê o andamento do mês, assiste ao Reels, aprova ou pede ajuste
e marca as tarefas dela.

## O que já funciona (versão 0.1)

- Login individual da equipe (admin e equipe).
- Quadro por cliente com os mesmos status do "Espaço das demandas" do ClickUp.
- Card aberto da demanda: brief, links do material cru e editado (Drive), roteiro, referência,
  legenda, responsável, prioridade, entrega única em destaque, tag Alteração, conversa e histórico.
- Envio do material editado direto no card: vídeo ou imagens do carrossel, com barra de progresso,
  envio retomável (se a internet cair, continua de onde parou) e capa tirada automaticamente do vídeo
  (dá para trocar por uma capa manual). Cada envio vira uma versão; a cliente sempre vê a mais nova.
- Link da cliente com a paleta dela: painel do mês por etapa, "Precisa de você" com check e
  comentário, "Para você aprovar" com a capa real, mensagem pronta para copiar, "O que estamos fazendo".
- Tela de aprovação: o Reels roda no player do próprio celular; carrossel desliza com o dedo.
  Aprovar leva a demanda para Feito. Pedir ajuste exige comentário, devolve para Design e coloca a
  tag Alteração sozinho.

## Próximas etapas

Visão geral (todos os clientes por status), Minhas demandas (Hoje/Semana/Mês), aba Gestão do cliente,
calendário por cliente, Entrada de áudio e conversa com transcrição, conector "manda pro CRM A3M"
no Claude, e espelho com o ClickUp durante a transição.

## Como colocar no ar

1. **Supabase** (supabase.com): crie um projeto na região São Paulo. Em *SQL Editor*, rode os arquivos de
   `supabase/migrations/` em ordem (0001, 0002, 0003) e depois `supabase/seed.sql` (dados de exemplo da Isabelle).
   No projeto atual da A3M isso já foi aplicado.
   Limite de tamanho por arquivo: no plano gratuito é 50 MB; para vídeos maiores, plano Pro e
   ajuste em *Storage > Settings*.
2. **Equipe**: em *Authentication > Users*, crie o usuário de cada pessoa (e-mail e senha). Depois,
   no SQL Editor:
   ```sql
   insert into perfis (id, nome, papel)
   select id, 'Marjorie', 'admin' from auth.users where email = 'email-da-marjorie@...';
   ```
   Repita para cada pessoa (papel `admin` ou `equipe`). Quem não tem perfil não vê nada.
3. **Vercel** (vercel.com): importe este repositório do GitHub e cadastre as variáveis do
   `.env.example` (URL e chaves do Supabase em *Project Settings > API*, e o domínio do sistema).
4. O link de cada cliente aparece no botão "Copiar link da cliente" dentro do quadro dela.
   Para cortar o acesso de um link, desative `link_ativo` do cliente; para trocar o link, gere um
   novo `link_token`.

## Vídeos

Exporte em **MP4 (H.264)**: é o formato que roda em qualquer celular. Se o arquivo não abrir no
navegador na hora do envio, o sistema avisa antes de subir. O cru continua no Drive (link no card);
no sistema sobe só o editado para aprovação. Os arquivos ficam privados: o link da cliente recebe
endereços temporários que valem 2 horas.

## Segurança

- A equipe só acessa dados se tiver perfil cadastrado (regras de acesso no banco, RLS).
- O link da cliente nunca lê o banco direto: o servidor valida o token e só devolve o que é dela e
  está marcado como visível. Comentários internos, brief, links do Drive, prioridade e responsável
  nunca vão para o link.
- Aprovar, pedir ajuste, comentar e marcar tarefa passam por funções no banco que conferem o token,
  a dona da demanda e a etapa. Um link não consegue mexer em conteúdo de outra cliente.

## Testes

`npm run test:db` sobe um Postgres descartável e testa as regras do link da cliente
(aprovação, ajuste com tag, token de outra cliente, link desativado, acesso anônimo).
