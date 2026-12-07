# Cloudflare Workers — FTB TRI
A configuração está na branch cloudflare-pages. Use Workers Static Assets, não é necessário recriar o banco Supabase.
Nome: ftb-tri
Branch de produção: cloudflare-pages
Diretório raiz: raiz do repositório
Build command: bash scripts/build-cloudflare.sh
Deploy command: npx wrangler deploy
Não configure segredos de backend no Worker estático.
Mantenha o Netlify até verificar a nova URL, o acesso ADM, a recuperação dos números de sorte e a separação entre sorteios públicos e administrativos.

## Endereço configurado no painel em 05/12/2026
https://ftb-tri.ftboficial.workers.dev/
Rota de produção pública habilitada no painel. Nova compilação solicitada após mudança do subdomínio; disponibilidade externa ainda precisa ser confirmada. Não alterar o Supabase ou o Netlify durante esta verificação.

## Preparação do sorteador semanal

- A branch de segurança registra o último commit do aplicativo anterior. A branch `feature/sorteador-semanal` contém a substituição da interface.
- Na homologação, aplique primeiro as duas migrações `ftb_weekly` e implante `ftb-weekly` com verificação de JWT no gateway desligada. A função valida a chave pública e verifica cada pedido ADM na função existente `ftb-dados`.
- Mantenha `ftb-dados` ativo para autenticação, senhas e dispositivos ADM. O novo sorteador usa somente `ftb_weekly_entries`; a tarefa agendada exclui inscrições e resultados desse conjunto semanal.
- Depois de validar, promova a branch à `cloudflare-pages` pelo fluxo de publicação já configurado. Confirme `/versao.json`, o portal público e `/admin/` no mesmo endereço.
- A desativação da hospedagem anterior e a exclusão de dados legados são etapas separadas. Nenhuma das duas está incluída nas migrações semanais.
- Para reproduzir a compressão dos arquivos oficiais, execute `python scripts/weekly-assets.py site weekly` após um build com as imagens originais disponíveis. A compilação padrão usa os WebPs já versionados.
