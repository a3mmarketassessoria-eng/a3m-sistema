# Importação do ClickUp

`dados_isabelle.py` guarda o que foi lido do ClickUp em 11/12/2026 (Espaço das demandas com Cliente = ISABELLE
e a lista "Isabelle Venite" da Gestão). `gerar_sql_compacto.py` transforma isso no SQL que foi rodado no Supabase.
Rodar de novo não duplica nada: cada demanda, comentário e item guarda o `clickup_id` de origem.

`gerar_clientes.py` lê `dados/*.txt` (Foz Falls, Guayí, Top Fishing e Country Roads, lidos em 11/12/2026) e gera o SQL
das demandas desses clientes, no padrão [POST 07] [CLIENTE] [MÊS]. Também não duplica: usa o `clickup_id`.
