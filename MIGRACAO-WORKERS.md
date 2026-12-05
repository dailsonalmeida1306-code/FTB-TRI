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
