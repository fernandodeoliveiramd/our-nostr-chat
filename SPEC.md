# Dunas Chat — Especificação v1

Cliente Nostr para um grupo fechado compartilhar textos e links, com capa para YouTube e Instagram.
Público: pessoas leigas acostumadas com WhatsApp. Idioma da interface: pt-BR.

Este documento é a fonte de verdade para quem for implementar (humano ou modelo).
Regra geral: **não adicionar nada que não esteja aqui.** Dúvida de escopo = não fazer e anotar em `PENDENCIAS.md`.

---

## 1. Escopo

**Dentro da v1**
- Criar conta só com um nome (chave gerada em silêncio).
- Entrar no grupo por link de convite + aprovação do administrador.
- Feed único, do mais novo para o mais antigo.
- Publicar texto simples e/ou um link.
- Capa automática para links do YouTube (thumbnail local + título via Worker oEmbed); Instagram e demais links usam cartão genérico.
- Comentários (um nível, sem resposta a comentário).
- Reações: ❤️ 👍 😂 😮 🙏 (uma por pessoa por post).
- Apagar o próprio post/comentário.
- Editar o próprio nome na tela Conta.
- Gestão de membros pelo administrador (listar aprovados, aprovar pedidos filtrados por código de convite e remover membro).
- Login discreto do administrador via extensão NIP-07 no desktop (sem expor jargão a usuários comuns).
- "Salvar minha conta" (backup com senha) e "Já tenho conta" (restaurar).
- PWA instalável, com entrada no menu "Compartilhar" do Android.

**Fora da v1** (não implementar)
- Upload de foto/vídeo, foto de perfil (usar iniciais coloridas).
- Mensagens privadas, múltiplos grupos, busca, notificações push.
- Tela de relays, seguir/deixar de seguir, zaps, NIP-05.
- App Android empacotado (fase 2, mesmo código via TWA).
- Restrição de leitura no relay (ver §7).

---

## 2. Stack

| Camada | Escolha |
|---|---|
| Build | Vite + React + TypeScript |
| Estilo | Tailwind CSS, tokens em `DESIGN.md` (tarefa T0) |
| Nostr | `nostr-tools` (SimplePool, finalizeEvent, nip19, nip49) |
| Estado | Zustand |
| Armazenamento local | IndexedDB via `idb-keyval` |
| PWA | `vite-plugin-pwa` |
| Hospedagem | Cloudflare Pages |
| Capas de link | Cloudflare Worker (`/worker`) |

Configuração por variável de ambiente (o domínio do relay vai mudar):

```
VITE_RELAY_URL=wss://relay.exemplo.com/
VITE_ADMIN_PUBKEY=<hex da chave do administrador>
VITE_PREVIEW_URL=<url do worker>
VITE_INVITE_CODE=<código de convite não óbvio>
```

Estrutura de pastas:

```
src/
  nostr/      pool, eventos, filtros, chaves (sem React aqui)
  stores/     zustand
  telas/      uma pasta por tela
  componentes/
worker/       preview de links
DESIGN.md  SPEC.md  PENDENCIAS.md
```

---

## 3. Vocabulário da interface

Nunca mostrar termos do protocolo.

| Protocolo | Na tela |
|---|---|
| nsec / chave privada | "sua conta" |
| backup da chave | "Salvar minha conta" |
| npub | não aparece |
| relay | não aparece |
| evento kind 1 | "publicação" |
| reply | "comentário" |
| lista de membros | "grupo" |

---

## 4. Eventos

Um único relay (`VITE_RELAY_URL`). Todos os eventos levam a tag `["client","cliente-nostr"]`.

### 4.1 Perfil — kind 0
`content`: `{"name":"<nome>"}`. Sem foto na v1.

### 4.2 Publicação — kind 1
- `content`: o texto digitado. Se houver link, ele também fica no fim do `content` (compatível com outros clientes).
- Tags quando há link:
  - `["r", "<url>"]`
  - `["title", "<título>"]` (se obtido)
  - `["image", "<url da capa>"]` (se obtida)
  - `["site", "youtube" | "instagram" | "<domínio>"]`

Quem publica resolve a capa **uma vez** e grava nas tags. Quem lê só usa as tags, nunca busca a capa de novo.

### 4.3 Comentário — kind 1 (NIP-10)
- `["e", "<id da publicação>", "<relay>", "root"]`
- `["p", "<autor da publicação>"]`

Só um nível: a interface não oferece "responder" em comentário.

### 4.4 Reação — kind 7 (NIP-25)
- `content`: um dos cinco emojis.
- `["e", "<id>"]`, `["p", "<autor>"]`
- Trocar de reação: publicar kind 5 apagando a anterior e depois a nova. Na leitura, vale a reação mais recente de cada autor.

### 4.5 Apagar — kind 5 (NIP-09)
`["e", "<id>"]`. Só para eventos próprios. A interface remove o item na hora.

### 4.6 Grupo — kind 30000 (NIP-51), publicado pelo administrador
- `["d","membros"]` + uma tag `["p","<pubkey>"]` por membro.
- O feed pede ao relay apenas `authors` = membros. Comentários e reações de quem não é membro são descartados no cliente.

### 4.7 Pedido de entrada — kind 30078 (NIP-78)
- `["d","cliente-nostr/pedido"]`, `content`: `{"nome":"...","convite":"<código>"}`.
- O administrador lista esses eventos na tela "Pedidos" e aprova (republica o kind 30000 com a nova pubkey) ou ignora.

---

## 5. Fluxos

### 5.1 Primeiro acesso
1. Abre o link `https://<app>/#convite=<código>`.
2. Tela única: "Como você quer ser chamado?" + botão "Entrar". Link pequeno: "Já tenho conta".
3. Ao tocar em Entrar: gera a chave, grava no IndexedDB, publica kind 0 e o pedido (4.7).
4. Tela de espera: "Pedido enviado. Você entra assim que <nome do admin> aprovar." Checa a lista de membros a cada 30 s e ao voltar para a aba.
5. Aprovado → feed.

Sem convite na URL e sem conta: tela "Peça um link de convite a quem te chamou".

### 5.2 Publicar
- Botão flutuante "+" → campo de texto. Colar um link mostra a capa abaixo em até 3 s; se demorar mais, publica com cartão genérico.
- Botão "Publicar". Aparece no feed imediatamente (otimista); em caso de erro, marca "não enviado, tocar para tentar de novo".

### 5.3 Compartilhar a partir de outro app (Android)
`share_target` no manifest (método GET, parâmetros `title`, `text`, `url`) abrindo `/compartilhar`.
Atenção: muitos apps mandam o link dentro de `text`, não de `url`. Extrair a primeira URL de qualquer um dos três campos e abrir o compositor já preenchido.

### 5.4 Salvar e restaurar conta
- Depois da primeira publicação, aviso discreto e persistente: "Salve sua conta para não perder o acesso".
- Salvar: pede uma senha (2 vezes), gera `ncryptsec` (NIP-49) e baixa o arquivo `minha-conta.txt`.
- Restaurar: escolhe o arquivo + senha.
- Texto obrigatório na tela de salvar: "Sem este arquivo e a senha, não é possível recuperar a conta se você trocar ou perder o aparelho."

### 5.5 Administrador
Quando a pubkey local é `VITE_ADMIN_PUBKEY`, aparece o item "Pedidos" (lista com nome, botão Aprovar) e "Copiar link de convite". O código de convite é uma constante de configuração na v1; a barreira real é a aprovação.

---

## 6. Capas de link

| Origem | Como |
|---|---|
| YouTube (`youtube.com/watch`, `youtu.be`, `/shorts/`) | Capa: `https://i.ytimg.com/vi/<ID>/hqdefault.jpg`, montada no cliente. Título: via Worker (oEmbed do YouTube). |
| Instagram (`/p/`, `/reel/`) | Cartão genérico com ícone do Instagram, domínio e URL (sem scraping nem R2 na v1). |
| Qualquer outro | Cartão com domínio e a URL. Sem busca. |

**Worker** — `GET /preview?url=<url>` → `{ "title": string|null, "image": string|null, "site": "youtube" }`
- Aceita somente `https` e somente hosts fixos do YouTube com ID de vídeo válido. Qualquer outro: 400. Isso impede uso como proxy aberto.
- Timeout de 2,5 s. Cache de 24 h por ID de vídeo normalizado. CORS liberado apenas para a origem do app (`ALLOWED_ORIGIN`).

**Decisão sobre Instagram (T11 adiada):** por bloqueios recorrentes da Meta a IPs de datacenter e expiração das URLs de imagem (o que quebraria tags `image` em eventos imutáveis), a T11 (cópia no R2) foi cortada da v1 e o Instagram permanece como cartão genérico limpo.

---

## 7. Segurança e limites

- A chave fica no IndexedDB sem criptografia (sem senha no dia a dia, criptografar seria só aparência). A defesa é impedir script alheio:
  - CSP estrita: `default-src 'self'`; `img-src` limitado a `i.ytimg.com` e ao domínio do Worker; `connect-src` limitado ao relay e ao Worker. Nenhum script de terceiros, nenhum analytics.
  - Conteúdo de eventos é sempre texto puro. Proibido `dangerouslySetInnerHTML`.
  - Links externos com `rel="noopener noreferrer"` e `target="_blank"`; aceitar apenas `http(s)`.
  - Imagens de capa: só carregar dos hosts permitidos; outro host = cartão genérico.
- Validar assinatura de todo evento recebido (`verifyEvent`).
- **Grupo fechado na v1 significa "curado", não "secreto".** O relay hoje aceita escrita de qualquer chave e leitura de qualquer pessoa que conheça o endereço. O cliente só mostra membros. Fase 2: restringir escrita no relay pela lista de membros, usando o servidor de admissão gRPC do nostr-rs-relay (`docs/grpc-extensions.md` no repositório do relay), para não precisar reiniciar o relay a cada novo membro.

---

## 8. Telas

1. **Boas-vindas** — nome + Entrar.
2. **Espera** — pedido enviado.
3. **Feed** — cartões: iniciais + nome + tempo relativo, texto, capa/cartão de link, barra de reações, contador de comentários.
4. **Compositor** — texto, prévia da capa, Publicar.
5. **Publicação** — post completo + comentários + campo fixo embaixo.
6. **Conta** — nome, Salvar minha conta, Sair (com confirmação que exige ter salvo).
7. **Pedidos** — só administrador.

Visual: seguir `DESIGN.md`. Alvos de toque de no mínimo 44 px, layout a partir de 360 px de largura, tema claro e escuro.

---

## 9. Tarefas

Cada tarefa é independente, feita em um commit, na ordem. "Pronto quando" é o critério de aceite.

| # | Tarefa | Pronto quando | Modelo sugerido |
|---|---|---|---|
| T0 | Ler github.com/block/buzz e escrever `DESIGN.md`: cores, tipografia, espaçamentos, raios, sombras, padrões de componente. Não copiar código nem imagens; conferir a licença. | `DESIGN.md` com tokens prontos para o Tailwind | Gemini Pro |
| T1 | Esqueleto: Vite, React, TS, Tailwind com os tokens, rotas vazias das 7 telas, variáveis de ambiente | `npm run build` passa; telas navegáveis | Antigravity |
| T2 | `src/nostr`: pool de um relay, publicar, assinar, validar; chave no IndexedDB | Teste unitário: gerar chave, assinar, verificar | Antigravity |
| T3 | Boas-vindas + kind 0 + pedido de entrada + tela de espera | Conta nova aparece no relay com perfil e pedido | Antigravity |
| T4 | Lista de membros (4.6) + tela Pedidos + link de convite | Admin aprova e o novo membro sai da espera | Antigravity |
| T5 | Feed somente leitura, filtrado por membros, com paginação por rolagem | Posts de não-membro não aparecem | Antigravity |
| T6 | Compositor de texto + publicação otimista + apagar | Publicar e apagar refletem em dois navegadores | Antigravity |
| T7 | Links: detecção, tags de 4.2, capa do YouTube no cliente, cartão genérico | Link do YouTube mostra capa; outro link mostra cartão | Antigravity |
| T8 | Worker `/preview` (YouTube título + tentativa Instagram sem R2) | Respeita lista de hosts, timeout e CORS | Antigravity |
| T9 | Comentários e reações | Trocar de reação deixa só a última | Antigravity |
| T10 | Salvar/restaurar conta (NIP-49) + PWA + `share_target` + CSP | Compartilhar do YouTube no Android abre o compositor preenchido; restaurar em outro navegador funciona | Antigravity |
| T11 | Instagram com cópia no R2 (limite: meio dia) | Capa aparece e continua visível 48 h depois, ou pendência registrada | Antigravity |
| T12 | Revisão de segurança de `src/nostr`, CSP e Worker | Lista de achados corrigida | Modelo mais forte, sessão curta |

Instrução para colar no início de cada sessão de implementação:

> Leia `SPEC.md` e `DESIGN.md`. Implemente apenas a tarefa T<n>. Não altere o escopo, não adicione bibliotecas fora do §2. Ao terminar, rode o build e os testes e descreva o que foi verificado.
