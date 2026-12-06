# Pendências e Dúvidas de Escopo (`PENDENCIAS.md`)

Registro de itens fora de escopo ou dúvidas surgidas durante a implementação, conforme regra geral do [`SPEC.md`](./SPEC.md).

- **T7 — ícone de "play" na capa do YouTube:** o `DESIGN.md` §9.3 não especifica, então a capa é exibida sem sobreposição de play.
- **T7 — Instagram:** sem tratamento visual próprio no `DESIGN.md`; usa o cartão genérico (domínio + URL) e a tag `["site","instagram"]`, sem `image`, até a T8/T11.
- **T7 — link do YouTube sem ID de vídeo** (canal, playlist): recebe `["site","youtube"]`, sem `image`, e aparece como cartão genérico.
- **T7 — título:** nenhum título é buscado ainda; `resolverPreview` em `src/nostr/links.ts` é o ponto de extensão da T8 (Worker).
- **T7 — vários `r` na mesma publicação:** o cartão usa apenas a primeira tag `r`.
- **T9 — reação "+" e outros conteúdos:** reações kind 7 de outros clientes com `+` (ou qualquer conteúdo fora dos cinco emojis, inclusive `❤` sem seletor de variação) são ignoradas, como pedido.
- **T9 — kind 5 e reação anterior:** a reação vigente de cada autor é a mais recente entre as não apagadas (empate de `created_at`: maior id). Ao trocar, a nova reação usa `created_at` pelo menos 1 s maior que a anterior.
- **T9 — comentário com `root` e `reply`:** se a tag `root` aponta para a publicação, o comentário aparece mesmo que haja `reply` para outro evento (a interface não oferece resposta a comentário; só o rótulo `root` é lido).
- **T9 — assinatura viva:** a busca inicial de interações é em lotes de 50 ids por filtro; a assinatura viva usa um único filtro `#e` com todas as publicações carregadas (reaberta quando a lista muda, com folga de 60 s; duplicatas caem por id). Exclusões (kind 5) de reações/comentários vêm da busca/assinatura de kind 5 que o feed já faz.
- **T9 — voltar ao feed:** a posição de rolagem é guardada ao abrir a publicação e restaurada ao voltar (botão "Voltar" ou botão do navegador). O id da publicação aberta não vai para a URL; recarregar a página em `/publicacao` mostra "Publicação não encontrada".
- **T9 — falha parcial na troca de reação:** se a exclusão da anterior chegar ao relay e a nova falhar, a interface fica sem reação (reflete o relay) e mostra o erro, em vez de restaurar a anterior.
- **T10 — compartilhar sem conta ou sem aprovação:** se `/compartilhar` abre para quem não tem conta ou ainda não foi aprovado, segue o fluxo normal de entrada (Boas-vindas ou Espera) e o conteúdo compartilhado é descartado; a pessoa precisa compartilhar de novo depois de entrar. Sem conexão com o relay, quem já tem conta continua no compositor preenchido.
- **T10 — rota `/compartilhar`:** depois de ler `title`, `text` e `url`, o app troca a barra de endereço para `/compositor` (sem a query), assim recarregar a página não reabre um compositor com o mesmo texto.
- **T10 — aviso "Salve sua conta":** aparece no feed enquanto a conta não foi salva e existe ao menos uma publicação da própria pessoa na lista carregada do feed (não há marcador separado de "primeira publicação"). A marca de "conta salva" fica em `localStorage` (`cliente-nostr:conta-salva`); limpar os dados do navegador sem sair da conta faz o aviso voltar, e a conta continua intacta no IndexedDB.
- **T10 — "Sair" e a marca de conta salva:** a marca registra que o arquivo foi baixado neste aparelho, não que a pessoa o guardou em lugar seguro nem que a senha foi anotada.
- **T10 — restaurar conta:** o nome mostrado vem do perfil publicado no relay (se houver conexão); restaurar sempre vai para a tela de espera, ou para o feed se a conta já for membro. A conta restaurada é tratada como "já salva".
- **T10 — CSP:** o `<meta>` não leva `frame-ancestors` (o navegador ignora a diretiva em `<meta>`); ela só vai no cabeçalho do `_headers`, que é gerado em `dist/` pelo plugin do Vite a partir de `VITE_RELAY_URL` e `VITE_PREVIEW_URL` (não existe `public/_headers` versionado). Os recursos pequenos deixaram de ser embutidos como `data:` (`assetsInlineLimit: 0`) para respeitar `font-src 'self'`. O `_headers` também marca `/sw.js` como `no-cache`.
- **T10 — ícones PWA:** gerados por `node scripts/gerar-icones.mjs` (balão branco sobre a cor primária); são provisórios, sem trabalho de marca.

## T12 — Revisão de segurança (achados que ficam em aberto)

Corrigido na revisão: ao aprovar um membro, a lista publicada passa a ser unida com a última
lista conhecida neste aparelho, para uma leitura incompleta do relay não remover ninguém.

Em aberto, por decisão de escopo da v1:

- **Não existe remover membro.** O administrador só adiciona. Remover alguém hoje exige publicar a
  lista à mão. Quando for implementado, a união com a lista local (acima) precisa respeitar remoções.
- **Pedidos de entrada são abertos.** O relay aceita escrita de qualquer chave, então qualquer pessoa
  que conheça o endereço pode enviar pedidos com qualquer nome. O administrador deve confirmar por
  fora (WhatsApp, pessoalmente) antes de aprovar um nome conhecido. Resolve-se na fase 2 (SPEC §7).
- **Nomes não são únicos.** Um membro pode trocar o nome para o de outro membro.
- **A chave fica sem criptografia no IndexedDB** (SPEC §7). A defesa é a CSP; qualquer mudança que
  afrouxe a CSP ou adicione script de terceiros reabre esse risco.
- **Dependências de desenvolvimento** têm alertas no `npm audit` (nenhum nas de produção). Afetam
  só a máquina de quem roda `npm run dev`/`npm test`; atualizar com `npm audit fix` em uma tarefa própria.
- **Arquivo de conta malicioso** pode pedir um custo de derivação de senha muito alto e travar a aba
  ao restaurar. Só afeta quem abrir um arquivo que não é o seu.

## Acabamento de UX da v1 (decisões)

- **Barra de desenvolvedor removida.** O cabeçalho só existe nas telas de quem já entrou; Boas-vindas, "Já tenho conta" e Espera não têm navegação. O botão "Cancelar" do compositor saiu (a seta de voltar do cabeçalho faz o mesmo).
- **Voltar:** a seta usa `history.back()` quando a entrada atual foi criada pelo app; sem histórico interno (página aberta direto pela URL ou por "Compartilhar") vai para o feed. Depois de publicar, o compositor continua na pilha do histórico (o botão voltar do Android a partir do feed reabre o compositor vazio); não alterei `stores/feed.ts` para isso.
- **Guardas de rota** em `src/stores/guardas.ts`, aplicadas em `App.tsx` (redirecionamento com `replaceState`). Nada é mostrado até a conta do aparelho ser lida. Exceção: sem conexão, quem já tem conta e abre `/compartilhar` mantém o compositor. `/publicacao` sem item aberto (página recarregada) vai para o feed.
- **Aprovação lembrada no aparelho** (`localStorage` `cliente-nostr:aprovado`, gravado quando a checagem confirma e apagado ao sair/restaurar): sem isso, um membro que abre o app sem conexão cairia na tela de Espera. Quem já era membro antes desta versão vê a Espera por um instante na primeira abertura, até a checagem terminar; um "Compartilhar" feito nesse instante é descartado (limitação já descrita acima).
- **Aviso de pedidos no feed** usa o `usePedidosStore` (carrega e assina ao abrir o feed, só para o administrador; falhas ficam em silêncio). O botão "Ignorar" continua guardando por aparelho.
- **Aparência:** "Automático" não grava nada (segue `prefers-color-scheme`, inclusive mudando em tempo real); "Claro"/"Escuro" gravam em `cliente-nostr:tema`, a mesma chave de antes. Quem tinha o tema escolhido pelo botão antigo continua com a escolha.
- **Menu "⋯"** só existe nos próprios posts e comentários; "Apagar" pede confirmação. O título da tela de Espera passou a "Aguardando aprovação" (antes repetia a frase abaixo dele).
- `viewport-fit=cover` foi adicionado ao `index.html` para `env(safe-area-inset-*)` funcionar no Android/PWA.
- Em 360 px a barra de reações e "N comentários" ocupam duas linhas no cartão; mantido assim (alvos de 44 px).
