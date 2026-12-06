# Dunas Chat — Identidade Flúor

**Criado por Grok (xAI), em 2026-12-05.**

Proposta de identidade. Não substitui o `DESIGN.md` e não altera nada em `src/`. O preview ao vivo está em [`preview-identidade.html`](./preview-identidade.html): abra o arquivo no navegador.

A medição de contraste abaixo foi feita com script Python (luminância relativa WCAG 2.x, sRGB). Cada cor HSL foi convertida pelo algoritmo do CSS, arredondada para 8 bits, e a razão foi calculada nesses bytes. Texto precisa de **4,5:1**. Componente de interface e o glifo do ícone precisam de **3:1**. Nenhum par obrigatório ficou abaixo do mínimo.

---

## 1. Conceito e personalidade

Um grupo fechado é uma folha. As pessoas entram para ler um texto e abrir um link. A marca é um marca-texto só: **rosa-flúor `#FF4278`**.

Esse pigmento pinta o ícone, a faixa de entrada, o botão principal, o botão flutuante, o selo de pedidos e um filete de 3 px no cartão de link. O restante é papel e tinta. No claro, papel `#FFFFFF` e tinta `#1B1A1E`. No escuro, noite `#111113` e tinta `#F5F3F7`. O mesmo rosa-flúor nos dois temas, para o ícone na gaveta do celular ser sempre o mesmo quadrado.

O nome continua **Dunas Chat**, no título, em peso 600. A cor não ilustra areia, bege nem deserto. Também não é o amarelo ácido do Buzz, nem o verde de mensageiro, nem um azul genérico de link.

Personalidade: direta, gráfica, quieta no texto e alta na assinatura. Quem já usa WhatsApp reconhece uma conversa. Quem vê o ícone de longe reconhece o rosa-flúor antes de ler o nome.

### Onde o flúor entra

| Lugar | Uso |
|---|---|
| Ícone do app | Campo inteiro `#FF4278`, glifo em tinta `#121217` |
| Boas-vindas e Espera | Faixa superior chapada, igual nos dois temas |
| Botão principal e FAB | Fundo flúor, rótulo em `#121217` |
| Selo de Pedidos | Fundo flúor, número em `#121217` |
| Cartão de link genérico | Filete esquerdo de 3 px |
| Reação escolhida | Fundo flúor a 16% (claro) ou 24% (escuro); o texto da pílula é `--accent`, não o flúor puro |

### Onde o flúor não entra

Corpo de publicação, metadado, link no meio do texto, erro, sucesso, aviso de backup, avatar, anel de foco e borda de campo. Link no texto usa `--accent` (a mesma família, em tinta que passa 4,5:1). O anel de foco é tinta no claro e branco no escuro. Erro, sucesso e aviso têm matizes próprios.

O flúor é sempre **campo**, nunca texto pequeno. Rótulo branco sobre `#FF4278` fica em 3,33:1 e não serve para texto de 16 px.

---

## 2. Paleta

Os canais estão no formato de `src/index.css`: `H S% L%`, usados como `hsl(var(--token))`. O hex é o que esse HSL produz em 8 bits. É esse hex que foi medido.

`--primary` é o rosa-flúor nos dois temas. `--primary-foreground` é a tinta do rótulo, também igual nos dois temas. `--accent` muda de luminosidade: vinho no claro, rosa claro no escuro.

### 2.1 Tema claro

| Token | HSL | Hex | Papel |
|---|---|---|---|
| `--background` | `0 0% 100%` | `#FFFFFF` | Página e texto corrido |
| `--foreground` | `250 8% 11%` | `#1B1A1E` | Texto de leitura |
| `--card` | `0 0% 100%` | `#FFFFFF` | Cartão de link, diálogos, bloco de conta |
| `--card-foreground` | `250 8% 11%` | `#1B1A1E` | Texto no cartão |
| `--popover` | `0 0% 100%` | `#FFFFFF` | Menu e diálogo |
| `--popover-foreground` | `250 8% 11%` | `#1B1A1E` | Texto no menu |
| `--primary` | `343 100% 63%` | `#FF4278` | Flúor: botão, FAB, faixa, ícone |
| `--primary-foreground` | `250 14% 8%` | `#121217` | Rótulo sobre o flúor e glifo do ícone |
| `--secondary` | `240 6% 94%` | `#EFEFF1` | Pílula inativa, botão secundário |
| `--secondary-foreground` | `250 8% 11%` | `#1B1A1E` | Texto sobre `--secondary` |
| `--muted` | `240 8% 96%` | `#F4F4F6` | Esqueleto, fundo de pílula suave |
| `--muted-foreground` | `247 6% 34%` | `#53515C` | Hora, domínio, placeholder |
| `--accent` | `328 80% 30%` | `#8A0F51` | Link no texto, reação ativa |
| `--accent-foreground` | `0 0% 100%` | `#FFFFFF` | Texto se `--accent` for fundo |
| `--destructive` | `4 80% 40%` | `#B81F14` | Apagar, erro, Sair |
| `--destructive-foreground` | `0 0% 100%` | `#FFFFFF` | Texto sobre o destrutivo |
| `--border` | `240 6% 89%` | `#E1E1E5` | Fio decorativo entre posts |
| `--input` | `245 5% 46%` | `#706F7B` | Borda de campo (componente) |
| `--ring` | `250 14% 8%` | `#121217` | Anel `focus-visible` |

| Token direto | Hex | Papel |
|---|---|---|
| `--status-success` | `#0C6E4A` | «Conta salva», «Aprovado» |
| `--status-warning` | `#854700` | Ação «Salvar» no aviso |
| `--status-warning-bg` | `rgba(133, 71, 0, 0.12)` | Faixa do aviso. Composto sobre `#FFFFFF`: `#F0E9E0` |
| `--surface-gradient-top` | `#FF4278` | Faixa de entrada. Os dois stops são iguais: campo chapado, sem gradiente |
| `--surface-gradient-bottom` | `#FF4278` | Idem |
| `--welcome-accent` | `#FF4278` | O flúor, agora com lugar |
| `--backup-ink` | `#854700` | Mesma tinta do aviso |

### 2.2 Tema escuro

| Token | HSL | Hex | Papel |
|---|---|---|---|
| `--background` | `240 6% 7%` | `#111113` | Página |
| `--foreground` | `270 22% 96%` | `#F5F3F7` | Texto de leitura |
| `--card` | `240 5% 11%` | `#1B1B1D` | Cartão de link e blocos |
| `--card-foreground` | `270 22% 96%` | `#F5F3F7` | Texto no cartão |
| `--popover` | `240 5% 14%` | `#222225` | Menu |
| `--popover-foreground` | `270 22% 96%` | `#F5F3F7` | Texto no menu |
| `--primary` | `343 100% 63%` | `#FF4278` | O mesmo flúor |
| `--primary-foreground` | `250 14% 8%` | `#121217` | O mesmo rótulo |
| `--secondary` | `240 4% 18%` | `#2C2C30` | Pílula inativa |
| `--secondary-foreground` | `270 22% 96%` | `#F5F3F7` | Texto sobre `--secondary` |
| `--muted` | `240 4% 16%` | `#27272A` | Esqueleto |
| `--muted-foreground` | `260 10% 78%` | `#C5C1CD` | Hora, domínio, placeholder |
| `--accent` | `328 100% 78%` | `#FF8FCB` | Link e reação ativa |
| `--accent-foreground` | `250 14% 8%` | `#121217` | Texto sobre `--accent` |
| `--destructive` | `8 95% 68%` | `#FB7560` | Erro e Sair |
| `--destructive-foreground` | `8 50% 12%` | `#2E130F` | Texto sobre o destrutivo |
| `--border` | `240 4% 20%` | `#313135` | Fio decorativo |
| `--input` | `240 4% 46%` | `#71717A` | Borda de campo |
| `--ring` | `0 0% 100%` | `#FFFFFF` | Anel de foco |

| Token direto | Hex | Papel |
|---|---|---|
| `--status-success` | `#59CF98` | Confirmação |
| `--status-warning` | `#F8B44F` | Ação do aviso |
| `--status-warning-bg` | `rgba(248, 180, 79, 0.16)` | Sobre `#111113`: `#362B1D`. Sobre `#1B1B1D`: `#3E3325` |
| `--surface-gradient-top` | `#FF4278` | A faixa de entrada não escurece |
| `--surface-gradient-bottom` | `#FF4278` | Idem |
| `--welcome-accent` | `#FF4278` | Idem |
| `--backup-ink` | `#F8B44F` | Mesma tinta do aviso |

### 2.3 `theme-color`

| Situação | Hex |
|---|---|
| Leitura, tema claro (cabeçalho branco) | `#FFFFFF` |
| Leitura, tema escuro | `#111113` |
| Boas-vindas, Espera e splash, nos dois temas | `#FF4278` |

O topo da entrada é flúor, então a barra do navegador acompanha a faixa. No feed, a barra acompanha o cabeçalho. `background_color` do manifest, na abertura, é `#FF4278`.

### 2.4 Contraste medido

Razão mínima: 4,5 texto, 3,0 interface. Placeholder usa `--muted-foreground` inteiro, sem opacidade de 70%.

**Texto, tema claro**

| Par | Razão |
|---|---:|
| `#1B1A1E` sobre `#FFFFFF` (foreground / background, card, popover) | 17,31:1 |
| `#1B1A1E` sobre `#F4F4F6` (foreground / muted) | 15,76:1 |
| `#1B1A1E` sobre `#EFEFF1` (foreground / secondary) | 15,07:1 |
| `#53515C` sobre `#FFFFFF` | 7,78:1 |
| `#53515C` sobre `#F4F4F6` | 7,08:1 |
| `#53515C` sobre `#EFEFF1` | 6,77:1 |
| `#121217` sobre `#FF4278` (rótulo do botão e glifo) | 5,60:1 |
| `#1B1A1E` sobre `#EFEFF1` (secondary-foreground) | 15,07:1 |
| `#8A0F51` sobre `#FFFFFF` | 9,26:1 |
| `#8A0F51` sobre `#F4F4F6` | 8,43:1 |
| `#FFFFFF` sobre `#8A0F51` | 9,26:1 |
| `#B81F14` sobre `#FFFFFF` | 6,47:1 |
| `#B81F14` sobre `#F4F4F6` | 5,89:1 |
| `#FFFFFF` sobre `#B81F14` | 6,47:1 |
| `#0C6E4A` sobre `#FFFFFF` | 6,28:1 |
| `#0C6E4A` sobre `#F4F4F6` | 5,72:1 |
| `#854700` sobre `#FFFFFF` | 7,24:1 |
| `#854700` sobre `#F4F4F6` | 6,60:1 |
| `#1B1A1E` sobre aviso `#F0E9E0` | 14,37:1 |
| `#854700` sobre aviso `#F0E9E0` | 6,02:1 |
| `#8A0F51` sobre reação `#FFE1E9` (flúor 16% sobre branco) | 7,58:1 |
| `#1B1A1E` sobre `#FFE1E9` | 14,18:1 |
| `#8A0F51` sobre `#F6D8E2` (flúor 16% sobre muted) | 6,98:1 |
| `#1B1A1E` sobre seleção `#FFCAD9` (flúor 28% sobre branco) | 12,12:1 |

**Interface, tema claro**

| Par | Razão |
|---|---:|
| `#FF4278` sobre `#FFFFFF` (botão, filete, FAB) | 3,33:1 |
| `#FF4278` sobre `#F4F4F6` | 3,03:1 |
| `#706F7B` sobre `#FFFFFF` (borda do campo) | 4,94:1 |
| `#706F7B` sobre `#F4F4F6` | 4,50:1 |
| `#121217` sobre `#FFFFFF` (anel) | 18,67:1 |
| `#121217` sobre `#FF4278` (anel encostado no botão) | 5,60:1 |

O filete do link senta em `--card` (`#FFFFFF`, 3,33:1). Sobre `--muted` ainda passa, em 3,03:1, que é o par mais justo da paleta. O cartão de link não usa `--muted` como fundo: no claro, página e cartão são o mesmo branco, e a separação fica com o filete, a borda e a sombra.

**Texto, tema escuro**

| Par | Razão |
|---|---:|
| `#F5F3F7` sobre `#111113` | 17,11:1 |
| `#F5F3F7` sobre `#1B1B1D` | 15,60:1 |
| `#F5F3F7` sobre `#222225` | 14,39:1 |
| `#F5F3F7` sobre `#27272A` | 13,51:1 |
| `#F5F3F7` sobre `#2C2C30` | 12,61:1 |
| `#C5C1CD` sobre `#111113` | 10,67:1 |
| `#C5C1CD` sobre `#1B1B1D` | 9,73:1 |
| `#C5C1CD` sobre `#27272A` | 8,43:1 |
| `#C5C1CD` sobre `#2C2C30` | 7,87:1 |
| `#C5C1CD` sobre `#222225` | 8,98:1 |
| `#121217` sobre `#FF4278` | 5,60:1 |
| `#FF8FCB` sobre `#111113` | 9,02:1 |
| `#FF8FCB` sobre `#1B1B1D` | 8,22:1 |
| `#FF8FCB` sobre `#27272A` | 7,12:1 |
| `#FF8FCB` sobre `#222225` | 7,59:1 |
| `#121217` sobre `#FF8FCB` | 8,93:1 |
| `#FB7560` sobre `#111113` | 7,02:1 |
| `#FB7560` sobre `#1B1B1D` | 6,40:1 |
| `#FB7560` sobre `#27272A` | 5,54:1 |
| `#FB7560` sobre `#222225` | 5,90:1 |
| `#2E130F` sobre `#FB7560` | 6,43:1 |
| `#59CF98` sobre `#111113` | 9,70:1 |
| `#59CF98` sobre `#1B1B1D` | 8,85:1 |
| `#59CF98` sobre `#27272A` | 7,66:1 |
| `#F8B44F` sobre `#111113` | 10,45:1 |
| `#F8B44F` sobre `#1B1B1D` | 9,53:1 |
| `#F8B44F` sobre `#27272A` | 8,25:1 |
| `#F5F3F7` sobre aviso `#362B1D` | 12,53:1 |
| `#F8B44F` sobre `#362B1D` | 7,65:1 |
| `#F5F3F7` sobre aviso no cartão `#3E3325` | 11,17:1 |
| `#F8B44F` sobre `#3E3325` | 6,82:1 |
| `#FF8FCB` sobre reação `#4A1D2B` (flúor 24% sobre `#111113`) | 6,69:1 |
| `#F5F3F7` sobre `#4A1D2B` | 12,68:1 |
| `#FF8FCB` sobre `#522433` (flúor 24% sobre card) | 6,05:1 |
| `#FF8FCB` sobre `#5B2D3D` (flúor 24% sobre muted) | 5,32:1 |
| `#F5F3F7` sobre seleção `#70253B` (flúor 40%) | 9,44:1 |

**Interface, tema escuro**

| Par | Razão |
|---|---:|
| `#FF4278` sobre `#111113` | 5,66:1 |
| `#FF4278` sobre `#1B1B1D` | 5,16:1 |
| `#FF4278` sobre `#222225` | 4,76:1 |
| `#71717A` sobre `#111113` | 3,90:1 |
| `#71717A` sobre `#1B1B1D` | 3,56:1 |
| `#71717A` sobre `#27272A` | 3,08:1 |
| `#71717A` sobre `#222225` | 3,28:1 |
| `#FFFFFF` sobre `#111113` (anel) | 18,86:1 |
| `#FFFFFF` sobre `#FF4278` | 3,33:1 |

**Fora do mínimo, de propósito**

| Par | Razão | Motivo |
|---|---:|---|
| `--border` sobre a página, claro | 1,30:1 | Fio decorativo. O post se separa pelo avatar, pelo espaço de 20 px e, se houver link, pelo cartão |
| `--border` sobre a página, escuro | 1,46:1 | Idem |
| Controle `disabled` a 40% de opacidade | isento | Componente inativo |

Seleção de texto: flúor a 28% no claro e a 40% no escuro. O texto por cima passa 4,5:1.

---

## 3. Sete cores de avatar

O hash não muda: `hash = (hash * 31 + charCode) | 0`, índice `Math.abs(hash) % 7`, semente = pubkey ou nome. As classes `bg-blue-500` e vizinhas saem. Cada avatar é um par explícito. As iniciais são brancas. O flúor não é cor de pessoa, para o botão continuar sendo a única massa rosa-flúor da tela.

| Índice | Nome | Fundo HSL | Fundo | Texto | Razão |
|---|---|---|---|---|---:|
| 0 | Vermelhão | `14 82% 40%` | `#BA3912` | `#FFFFFF` | 5,70:1 |
| 1 | Âmbar | `38 92% 30%` | `#935F06` | `#FFFFFF` | 5,41:1 |
| 2 | Verde | `158 70% 28%` | `#157955` | `#FFFFFF` | 5,39:1 |
| 3 | Teal | `188 78% 30%` | `#117888` | `#FFFFFF` | 5,16:1 |
| 4 | Azul | `222 72% 42%` | `#1E4CB8` | `#FFFFFF` | 7,55:1 |
| 5 | Violeta | `262 62% 46%` | `#622DBE` | `#FFFFFF` | 7,96:1 |
| 6 | Ameixa | `318 48% 40%` | `#97357A` | `#FFFFFF` | 6,76:1 |

Tamanhos atuais permanecem: `sm` 32 px, feed 36 px, `md` 40 px, `lg` 56 px. Peso 600. Círculo. Sombra `shadow-xs`.

---

## 4. Ícone

Bolha geométrica, cauda no canto inferior esquerdo. É conversa numa olhada, em 16 px e em 192 px. O campo é o flúor. O glifo é `#121217` (5,60:1). Sem telefone, sem lápis, sem areia.

O desenho de 16, 192 e 512 usa o glifo na escala abaixo. O maskable reduz o mesmo glifo para **0,64** a partir do centro, dentro do círculo seguro de 66/108. Os dois arquivos são quadrados de ponta a ponta: quem recorta é o sistema.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" role="img" aria-label="Dunas Chat">
  <rect width="108" height="108" fill="#FF4278"/>
  <path fill="#121217" d="M26 22h52a14 14 0 0 1 14 14v24a14 14 0 0 1-14 14H52l-16 20 4-20H26a14 14 0 0 1-14-14V36a14 14 0 0 1 14-14z"/>
</svg>
```

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" role="img" aria-label="Dunas Chat">
  <rect width="108" height="108" fill="#FF4278"/>
  <g transform="translate(54 54) scale(0.64) translate(-54 -54)">
    <path fill="#121217" d="M26 22h52a14 14 0 0 1 14 14v24a14 14 0 0 1-14 14H52l-16 20 4-20H26a14 14 0 0 1-14-14V36a14 14 0 0 1 14-14z"/>
  </g>
</svg>
```

No cabeçalho do app, o mesmo símbolo aparece a 28 px, já sobre o quadrado flúor com raio 8 px. Não há wordmark desenhado dentro do ícone.

---

## 5. Tipo, ritmo e foco

A fonte do produto continua **Inter Variable**, local, como em `src/main.tsx`. Uma segunda fonte seria enfeite e esbarraria na CSP. O preview HTML usa a pilha de sistema porque não carrega CDN.

Escala atual permanece: `text-message` 15 px / 22 px no post, `text-base` 16 px nos campos (evita zoom no iOS), `text-title` na pergunta de entrada, `text-lg` no cabeçalho.

| Peça | Medida |
|---|---|
| Largura mínima | 360 px, sem rolagem horizontal |
| Coluna do feed | 100% no celular, `max-w-xl` (576 px) no desktop |
| Alvo de toque | 44 × 44 px |
| Botão principal | 52 px de altura, pílula |
| FAB | 56 px, 16 px da borda, acima da safe area |
| Cabeçalho | 56 px, sticky |
| Espaço entre posts | 4 px de respiro e um fio de 1 px |
| Filete do link | 3 px, `--primary` |
| Anel de foco | 2 px sólido `--ring`, `outline-offset: 2 px`, só em `:focus-visible` |
| Hover do botão flúor | véu `rgb(18 18 23 / 0.06)` por cima. A cor não troca de matiz |
| Pressão | `scale(0.99)` no botão, `scale(0.96)` no FAB, 150 ms |
| Desabilitado | opacidade 0,4 |
| Movimento | nada além disso. `prefers-reduced-motion` já zera animação |

O fio entre posts é decorativo (1,30:1 no claro). Não é o que separa um post do outro.

---

## 6. Componentes

### 6.1 Entrada e espera

Os dois temas usam a mesma estrutura. Faixa superior de 220 px em `#FF4278`. Abaixo, a cor da página (`#FFFFFF` ou `#111113`). O cartão branco ou escuro sobe 48 px sobre a faixa, `max-width: 490px`, raio 28 px, padding 28 px no celular e 32 px no desktop, sombra `--shadow-welcome`.

O ícone de 64 px fica na faixa, centrado, acima do cartão.

**Boas-vindas.** Pergunta «Como você quer ser chamado?» em `text-title`. Campo de 48 px, texto 16 px, raio 12 px, borda `--input`, placeholder na cor `--muted-foreground`. Botão «Entrar» com 52 px, largura total, flúor, rótulo `#121217`. Link «Já tenho conta» com 44 px de altura, cor `--muted-foreground`, sublinhado. Estado de envio: o botão lê «Entrando…» e desabilita.

**Espera.** O mesmo palco. Um relógio desenhado, estático, sem pulso. Título «Pedido enviado.» Texto: «Você entra assim que {nome} aprovar.» Sem identificador hexadecimal.

### 6.2 Cabeçalho

Sticky, 56 px, fundo da página a 92% com `backdrop-blur`, fio inferior `--border`. À esquerda, marca de 28 px e o título **Dunas Chat** em 18 px, peso 600, tracking `-0.02em`. À direita, «Pedidos» (só admin) com selo flúor e a conta, cada um com alvo de 44 px.

O selo é um círculo flúor com o número em `#121217` (5,60:1, válido também em 11 px).

### 6.3 Feed em lista

O post não tem caixa, raio nem sombra. A leitura é a página.

1. Avatar 36 px, nome 14 px peso 600, ponto, hora 12 px em `--muted-foreground`.
2. Texto 15 px / 22 px, `whitespace-pre-wrap`, quebra em qualquer ponto longo.
3. Se houver link, aí sim um cartão. O link com capa (YouTube) usa imagem 16:9, raio 12 px, domínio 12 px e título 14 px peso 600. O link sem capa usa fundo `--card`, raio 12 px à direita, filete esquerdo de 3 px flúor, domínio e título. Sombra `--shadow-card`.
4. URL dentro do parágrafo, quando aparecer, é `--accent` com sublinhado a 3 px. O endereço não fica solto e sem ação ao lado de um cartão que já leva ao mesmo lugar: o cartão é o clique, o texto do post pode repetir o link em `--accent`.

Estado de falha: a frase «Não enviado. Toque para tentar de novo.» em `--destructive`, alvo de 44 px, alinhada à esquerda. Sem borda vermelha em volta do post inteiro.

Feed vazio: uma frase, «Nenhuma publicação ainda.», e o FAB. Sem ilustração.

### 6.4 Reações em 360 px

Cinco pílulas de 44 px abertas o tempo todo estouram a linha. O estado quieto é uma linha só:

- Botão **Reagir**, 44 px de altura, fundo `--secondary`, texto `--foreground`.
- Só as reações que já têm contagem, como pílula.
- **Comentar** com o número, à direita.

A pílula escolhida leva fundo de flúor a 16% (claro) ou 24% (escuro), texto `--accent`, `aria-pressed="true"`.

Tocar em Reagir abre as cinco (`❤️` `👍` `😂` `😮` `🙏`) numa segunda linha. Cada uma tem 44 × 44. Cinco cabem: 5 × 44 + 4 × 6 = 244 px, dentro dos 328 px úteis (360 − 32 de padding). A linha fechada, com duas contagens, fica em torno de 270 px.

### 6.5 Conta

Avatar de 56 px. Campo do nome a 16 px e botão «Salvar nome» de 44 px.

Bloco «Salvar minha conta», raio 16 px, borda `--border`. O aviso obrigatório, em `--foreground` sobre `--status-warning-bg`:

> Sem este arquivo e a senha, não é possível recuperar a conta se você trocar ou perder o aparelho.

A ação do aviso, quando houver, usa `--status-warning` (6,02:1 no claro, 7,65:1 no escuro). Dois campos de senha, 44 px, texto 16 px. Botão «Baixar minha-conta.txt», 52 px, flúor. «Sair» é contorno `--destructive`, 44 px, e abre confirmação. Confirmação prende foco e fecha com Esc.

«Conta salva neste aparelho.» usa `--status-success`.

### 6.6 Foco, estados e microdetalhe

- Todo campo, inclusive textarea do compositor e comentário, usa `outline: 2px solid var(--ring)` e `outline-offset: 2px` em `:focus-visible`. O anel não depende de estar dentro do flúor: no claro a tinta sobre o flúor é 5,60:1; no escuro o branco sobre o flúor é 3,33:1.
- `overflow: hidden` fica na imagem do link, não no elemento focável, para o anel não ser cortado.
- Hover do flúor escurece com um véu de 6%, sem trocar o pigmento.
- `active` só reduz a escala em 1% (4% no FAB).
- Esqueleto de capa continua `animate-pulse` em `--muted`.
- Banner sem conexão: texto `--foreground` sobre `--secondary`. Sem cor nova.
- Nada de bounce, nada de transição de tela.

---

## 7. Sombra

Sombras em variável, para o escuro ficar mais fundo sem outro desenho.

```css
:root {
  --shadow-xs: 0 1px 2px rgb(18 18 23 / 0.06);
  --shadow-card: 0 8px 24px -6px rgb(18 18 23 / 0.08), 0 2px 6px rgb(18 18 23 / 0.04);
  --shadow-welcome: 0 18px 40px rgb(18 18 23 / 0.16);
  --shadow-popover: 0 8px 24px rgb(18 18 23 / 0.12);
  --shadow-fab: 0 10px 24px -6px rgb(255 66 120 / 0.45), 0 4px 10px rgb(18 18 23 / 0.2);
}
.dark {
  --shadow-card: 0 8px 24px -8px rgb(0 0 0 / 0.5);
  --shadow-welcome: 0 18px 40px rgb(0 0 0 / 0.45);
  --shadow-popover: 0 8px 24px rgb(0 0 0 / 0.4);
}
```

No `tailwind.config.js`, apontar `boxShadow` para essas variáveis. Raios, espaçamento e `darkMode: "class"` ficam como estão.

---

## 8. Bloco pronto para `src/index.css`

Quando for a hora de aplicar. Este arquivo não faz essa troca.

```css
:root {
  --radius: 0.625rem;
  --type-rem: 1rem;

  --background: 0 0% 100%;
  --foreground: 250 8% 11%;
  --card: 0 0% 100%;
  --card-foreground: 250 8% 11%;
  --popover: 0 0% 100%;
  --popover-foreground: 250 8% 11%;

  --primary: 343 100% 63%;
  --primary-foreground: 250 14% 8%;
  --secondary: 240 6% 94%;
  --secondary-foreground: 250 8% 11%;
  --muted: 240 8% 96%;
  --muted-foreground: 247 6% 34%;
  --accent: 328 80% 30%;
  --accent-foreground: 0 0% 100%;
  --destructive: 4 80% 40%;
  --destructive-foreground: 0 0% 100%;

  --border: 240 6% 89%;
  --input: 245 5% 46%;
  --ring: 250 14% 8%;

  --status-success: #0c6e4a;
  --status-warning: #854700;
  --status-warning-bg: rgba(133, 71, 0, 0.12);
  --surface-gradient-top: #ff4278;
  --surface-gradient-bottom: #ff4278;
  --welcome-accent: #ff4278;
  --backup-ink: #854700;

  --avatar-0: #ba3912;
  --avatar-1: #935f06;
  --avatar-2: #157955;
  --avatar-3: #117888;
  --avatar-4: #1e4cb8;
  --avatar-5: #622dbe;
  --avatar-6: #97357a;
}

.dark {
  --background: 240 6% 7%;
  --foreground: 270 22% 96%;
  --card: 240 5% 11%;
  --card-foreground: 270 22% 96%;
  --popover: 240 5% 14%;
  --popover-foreground: 270 22% 96%;

  --primary: 343 100% 63%;
  --primary-foreground: 250 14% 8%;
  --secondary: 240 4% 18%;
  --secondary-foreground: 270 22% 96%;
  --muted: 240 4% 16%;
  --muted-foreground: 260 10% 78%;
  --accent: 328 100% 78%;
  --accent-foreground: 250 14% 8%;
  --destructive: 8 95% 68%;
  --destructive-foreground: 8 50% 12%;

  --border: 240 4% 20%;
  --input: 240 4% 46%;
  --ring: 0 0% 100%;

  --status-success: #59cf98;
  --status-warning: #f8b44f;
  --status-warning-bg: rgba(248, 180, 79, 0.16);
  --surface-gradient-top: #ff4278;
  --surface-gradient-bottom: #ff4278;
  --welcome-accent: #ff4278;
  --backup-ink: #f8b44f;
}
```

Os nomes de token que o Tailwind já lê (`background`, `foreground`, `primary`, `accent`, `success`, `warning`, `welcome`, `backup-ink`) continuam válidos. Avatar entra como cor arbitrária ou como `avatar.0` … `avatar.6` no `theme.extend.colors`, com texto `text-white`.
