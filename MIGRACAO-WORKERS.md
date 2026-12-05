# Cloudflare Workers — FTB TRI
A configuração está na branch cloudflare-pages. Use Workers Static Assets, não é necessário recriar o banco Supabase.
Nome: ftb-tri
Branch de produção: cloudflare-pages
Diretório raiz: raiz do repositório
Build command: bash scripts/build-cloudflare.sh
Deploy command: npx wrangler deploy
Não configure segredos de backend no Worker estático.
Mantenha o Netlify até verificar a nova URL, o acesso ADM, a recuperação dos números de sorte e a separação entre sorteios públicos e administrativos.
