# Dunas Chat

Cliente Nostr para um grupo fechado compartilhar textos e links, com foco em simplicidade para pessoas acostumadas ao WhatsApp e identidade visual própria (**Identidade Flúor**, `#FF4278`).

## Configuração inicial (`.env`)

Crie um arquivo `.env` na raiz do projeto (você pode copiar `.env.example` como base):

```env
VITE_RELAY_URL=wss://relay.exemplo.com/
VITE_ADMIN_PUBKEY=
VITE_PREVIEW_URL=https://preview.exemplo.com
VITE_INVITE_CODE=troque-por-um-codigo-nao-obvio
```

## Acesso do administrador

### Opção 1 — Extensão NIP-07 no desktop (recomendado se você já tem uma chave Nostr)

1. Preencha `VITE_ADMIN_PUBKEY` no `.env` (ou nas variáveis do Cloudflare Pages) com a sua pubkey hexadecimal de 64 caracteres e defina um `VITE_INVITE_CODE` não óbvio.
2. Abra o aplicativo no navegador desktop com sua extensão NIP-07 ativa.
3. Na tela inicial, toque no link discreto **Entrar com extensão do navegador**. A chave privada permanece na extensão (nunca é gravada no IndexedDB).
4. O aplicativo abrirá o feed diretamente e exibirá **Pedidos** no cabeçalho para aprovar pedidos, copiar o link de convite e gerenciar/remover membros.

### Opção 2 — Bootstrap gerando conta nova no navegador

1. Deixe `VITE_ADMIN_PUBKEY=` vazio e rode `npm ci` + `npm run dev`.
2. Abra `http://localhost:5173/#convite=<seu-codigo>`, informe seu nome e toque em **Entrar**.
3. Na tela de **Espera** (que mostra o quadro **Identificador da conta** somente enquanto `VITE_ADMIN_PUBKEY` estiver vazio), copie a pubkey hexadecimal.
4. **Salve sua conta antes de ir para produção:** depois de configurar `VITE_ADMIN_PUBKEY` e recarregar, baixe `minha-conta.txt` em **Sua conta** e guarde o arquivo + senha em dois lugares seguros.

## Worker de prévia de links (`worker/`)

O Worker (`worker/index.ts`) busca apenas o **título de vídeos do YouTube via oEmbed** (`GET /preview?url=...`), com lista fixa de hosts YouTube em `https://`, timeout de 2,5 s, cache de 24 h por ID de vídeo e CORS estrito (`ALLOWED_ORIGIN`).

1. Copie `worker/wrangler.toml.example` para `worker/wrangler.toml` (este arquivo é ignorado pelo Git) e ajuste o domínio e `ALLOWED_ORIGIN` para a origem exata do app no Cloudflare Pages.
2. Faça deploy na pasta `worker/` com `npx wrangler deploy`.
3. Configure `VITE_PREVIEW_URL` no Cloudflare Pages com a URL publicada do Worker e faça novo build para atualizar a CSP (`_headers`).

## Scripts disponíveis

- `npm run dev` — inicia o servidor de desenvolvimento Vite.
- `npm test` — executa a suíte de testes unitários com Vitest (cliente + Worker).
- `npm run build` — valida tipos TypeScript (`tsc -b`) e gera o pacote de produção em `dist/` (incluindo `_headers` com CSP e PWA).
- `node scripts/gerar-icones.mjs` — regenera os ícones PWA da Identidade Flúor em `public/`.

## Documentação interna

- [`SPEC.md`](./SPEC.md) — Especificação funcional e regras de escopo.
- [`IDENTIDADE.md`](./IDENTIDADE.md) — Identidade visual Flúor (`#FF4278`), tokens HSL, contrastes WCAG AA e SVG dos ícones.
- [`DESIGN.md`](./DESIGN.md) — Referência original de arquitetura de layout e telas.
- [`PENDENCIAS.md`](./PENDENCIAS.md) — Registro de pendências e decisões de escopo.
