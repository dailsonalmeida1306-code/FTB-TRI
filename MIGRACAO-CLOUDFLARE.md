# Migração paralela FTB TRI — Cloudflare Pages

Não substituir o endereço atual durante o evento de 04/12/2026. Esta branch é isolada de main e mantém o mesmo backend Supabase, sem alterações de dados.

## Configuração na conta Cloudflare
Workers & Pages → Create application → Pages → Import an existing Git repository. Autorizar somente o repositório FTB-TRI.

- Repositório: dailsonalmeida1306-code/FTB-TRI
- Nome sugerido: ftb-tri (sujeito à disponibilidade)
- Production branch: cloudflare-pages
- Framework preset: None
- Build command: bash scripts/build-cloudflare.sh
- Build output directory: site
- Root directory: raiz do repositório
- Sem necessidade de cadastrar chave secreta Supabase na hospedagem. A aplicação usa o mesmo backend existente.

## Antes de divulgar o novo endereço
1. Confirmar build e publicação com o SHA em /versao.json.
2. Verificar os dez arquivos da galeria, menu e carteirinha.
3. Testar login pessoal do administrador em aparelho autorizado e em outro navegador. Não enviar senha nem credencial por chat.
4. Verificar acesso público sem ADM, sem histórico e sem premiações ocultas.
5. Validar no iPhone e Android; não executar sorteios reais para testar.
6. O armazenamento do navegador é separado por domínio. Atletas já cadastrados não devem se recadastrar: será necessário um fluxo seguro de recuperação de acesso ou migração com consentimento. Não transferir segredos pela URL. Não desligar Netlify até que isso esteja validado.
7. Só após aprovação do responsável divulgar o novo endereço e decidir a retirada do anterior.
