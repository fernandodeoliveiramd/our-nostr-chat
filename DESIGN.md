# Dunas Chat — Design System e Tokens Visuais (`DESIGN.md`)

Especificação visual derivada da análise de arquitetura de estilo do projeto `block/buzz` (desktop, web e mobile), adaptada ao escopo enxuto do **Dunas Chat** definido em [`SPEC.md`](./SPEC.md).

---

## 1. Licença e Conformidade da Referência

- **Repositório analisado:** `github.com/block/buzz`
- **Licença na origem:** **Apache License 2.0** (`LICENSE` na raiz do repositório).
- **Escopo de uso neste documento:** Nenhuma linha de código-fonte, componente React/Flutter, ícone proprietário ou imagem/textura foi copiada. Este documento registra exclusivamente especificações métricas, relações cromáticas, escalas tipográficas e diretrizes de interface para orientar a configuração do Tailwind CSS na tarefa **T1**.

---

## 2. Princípios Visuais

1. **Clareza para público leigo (padrão mensageiro):** Hierarquia limpa, sem jargões técnicos, com foco no conteúdo (texto, capa de link, reações e comentários).
2. **Superfícies planas e bordas sutis:** O feed e os cartões priorizam planos neutros com bordas translúcidas (`1px`) em vez de sombras pesadas, reservando elevação para elementos flutuantes (botão `+`, modais e menus).
3. **Contraste de leitura confortável:** O tema claro combina fundo branco/gelo com tinta grafite (`#24292E` / `#0A0A0A`); o tema escuro usa fundo grafite profundo (`#1A1A1A` / `#24292E`) com texto claro (`#E1E4E8`), evitando fadiga visual.
4. **Identidade acolhedora nas telas de entrada:** As telas de Boas-vindas e Espera usam o gradiente suave característico da marca no topo/fundo (`#E6E6B6 → #C4D0DA` no claro; `#4A4616 → #0A1423` no escuro) e botões principais em formato pílula (`rounded-full`).
5. **Acessibilidade tátil (Mobile-first):** Largura mínima suportada de **360 px** e alvos de toque de no mínimo **44 × 44 px** (`2.75rem`) em todos os controles interativos.

---

## 3. Cores e Temas (Claro e Escuro)

Os tokens seguem a convenção semântica em canais `H S% L%` (compatível com modificadores de opacidade do Tailwind como `bg-primary/10` e `border-border/70`), acompanhados de tokens diretos para gradientes e estados.

### 3.1. Paleta Semântica Principal

| Token CSS | Papel na Interface | Tema Claro (Hex aprox.) | Tema Claro (`H S% L%`) | Tema Escuro (Hex aprox.) | Tema Escuro (`H S% L%`) |
|---|---|---|---|---|---|
| `--background` | Fundo principal da tela | `#FFFFFF` | `0 0% 100%` | `#1A1A1A` | `0 0% 10.2%` |
| `--foreground` | Texto principal de leitura | `#1F2328` | `213 13% 14%` | `#E6EDF3` | `212 35% 93%` |
| `--card` | Superfície de cartões / posts | `#FFFFFF` | `0 0% 100%` | `#22252A` | `218 11% 15%` |
| `--card-foreground` | Texto dentro de cartões | `#1F2328` | `213 13% 14%` | `#E6EDF3` | `212 35% 93%` |
| `--popover` | Menus flutuantes e diálogos | `#FFFFFF` | `0 0% 100%` | `#282C34` | `220 13% 18%` |
| `--popover-foreground` | Texto em menus/diálogos | `#1F2328` | `213 13% 14%` | `#E6EDF3` | `212 35% 93%` |
| `--primary` | Ação principal / destaque ativo | `#24292E` | `210 12% 16%` | `#E6EDF3` | `212 35% 93%` |
| `--primary-foreground` | Texto sobre `--primary` | `#FFFFFF` | `0 0% 100%` | `#1A1A1A` | `0 0% 10.2%` |
| `--secondary` | Controles secundários e pílulas | `#F3F4F6` | `220 14% 96%` | `#2D323B` | `219 13% 20%` |
| `--secondary-foreground` | Texto sobre `--secondary` | `#1F2328` | `213 13% 14%` | `#E6EDF3` | `212 35% 93%` |
| `--muted` | Fundos discretos, esqueletos e capas vazias | `#F5F5F6` | `240 5% 96%` | `#282A30` | `225 9% 17%` |
| `--muted-foreground` | Metadados, tempo relativo, placeholders | `#646464` | `0 0% 39%` | `#9CA3AF` | `218 11% 65%` |
| `--accent` | Destaque interativo (links, reação ativa) | `#2B4FE0` | `228 74% 52%` | `#60A5FA` | `213 94% 68%` |
| `--accent-foreground` | Texto sobre `--accent` | `#FFFFFF` | `0 0% 100%` | `#0A0C10` | `220 23% 5%` |
| `--destructive` | Apagar publicação, erro de envio, sair | `#CE2C31` | `358 65% 49%` | `#F87171` | `0 91% 71%` |
| `--destructive-foreground` | Texto sobre `--destructive` | `#FFFFFF` | `0 0% 100%` | `#191111` | `0 19% 8%` |
| `--border` | Divisórias de feed e contornos de cartão | `#E5E7EB` | `220 13% 91%` | `#30363D` | `212 12% 21%` |
| `--input` | Borda de campos de texto | `#D1D5DB` | `216 12% 84%` | `#3B424C` | `215 13% 26%` |
| `--ring` | Anel de foco (`focus-visible`) | `#2B4FE0` | `228 74% 52%` | `#60A5FA` | `213 94% 68%` |

### 3.2. Cores de Estado, Atmosfera (Gradiente) e Aviso de Backup

| Token CSS | Uso no Dunas Chat | Tema Claro | Tema Escuro |
|---|---|---|---|
| `--status-success` | Confirmação ("Conta salva", "Aprovado") | `#1A7F37` | `#3FB950` |
| `--status-warning` | Aviso persistente "Salve sua conta" | `#9A6700` | `#D29922` |
| `--status-warning-bg` | Fundo do banner de aviso de backup | `rgba(154, 103, 0, 0.08)` | `rgba(210, 153, 34, 0.12)` |
| `--surface-gradient-top` | Topo do gradiente (Boas-vindas, Espera, Cabeçalho) | `#E6E6B6` | `#4A4616` |
| `--surface-gradient-bottom` | Base do gradiente (Boas-vindas, Espera) | `#C4D0DA` | `#0A1423` |
| `--welcome-accent` | Destaque visual na entrada / onboarding | `#D7D72E` | `#D7D72E` |
| `--backup-ink` | Destaque de alerta na tela de salvar conta | `#717106` | `#E0E0B0` |

### 3.3. Paleta Determinística para Avatares de Iniciais

Como a v1 não possui foto de perfil (`SPEC.md` §1 e §8), todo membro é representado por um avatar circular com 1 ou 2 iniciais e cor escolhida de forma determinística a partir de um hash simples (`charCode * 31`) do nome ou `pubkey`:

| Índice | Família | Classes Tailwind (Fundo + Texto) | Hex Fundo | Hex Texto |
|---|---|---|---|---|
| `0` | Azul | `bg-blue-500 text-white` | `#3B82F6` | `#FFFFFF` |
| `1` | Esmeralda | `bg-emerald-500 text-white` | `#10B981` | `#FFFFFF` |
| `2` | Âmbar | `bg-amber-400 text-amber-950` | `#FBBF24` | `#451A03` |
| `3` | Rosa | `bg-rose-500 text-white` | `#F43F5E` | `#FFFFFF` |
| `4` | Ciano | `bg-cyan-400 text-cyan-950` | `#22D3EE` | `#083344` |
| `5` | Violeta | `bg-violet-500 text-white` | `#8B5CF6` | `#FFFFFF` |
| `6` | Laranja | `bg-orange-500 text-white` | `#F97316` | `#FFFFFF` |

---

## 4. Tipografia

### 4.1. Famílias de Fonte

- **Interface e leitura (`font-sans`):** `"Inter Variable"`, `Inter`, `"Avenir Next"`, `"Segoe UI"`, `system-ui`, `-apple-system`, `sans-serif`.
- **Auto-hospedagem obrigatória (CSP §7):** A fonte `"Inter Variable"` deve ser empacotada localmente via `@fontsource-variable/inter` (importado em `src/main.tsx`), **nunca** carregada do Google Fonts ou CDNs externos, respeitando `default-src 'self'`.
- **Dados técnicos eventuais (`font-mono`):** `ui-monospace`, `SFMono-Regular`, `Menlo`, `Monaco`, `Consolas`, `monospace` (usado apenas se necessário em campos de código de convite).
- **Renderização base no `body`:** `antialiased`, `text-rendering: optimizeLegibility`, `font-variant-emoji: unicode`.

### 4.2. Escala Tipográfica

A escala deriva de `--type-rem: 1rem` (`16px` padrão), garantindo que o zoom do sistema/navegador escale textos e espaçamentos proporcionalmente. Para o público leigo acostumado ao WhatsApp, o corpo de publicação no mobile usa `15px`–`16px` (`text-message` / `text-base`) para leitura confortável.

| Token Tailwind | Tamanho (`rem` / `px`) | Altura de Linha (`line-height`) | Peso (`font-weight`) | Uso no Dunas Chat |
|---|---|---|---|---|
| `text-2xs` | `0.6875rem` (`11px`) | `0.875rem` (`14px`) | `500` (`font-medium`) | Contadores compactos, selos secundários |
| `text-xs` | `0.75rem` (`12px`) | `1rem` (`16px`) | `400` / `500` | Tempo relativo (`há 5 min`), domínio do link, contadores de reação |
| `text-sm` | `0.875rem` (`14px`) | `1.25rem` (`20px`) | `400` / `500` / `600` | Nome do autor (`font-semibold`), comentários, botões secundários, descrições |
| `text-message` | `0.9375rem` (`15px`) | `1.375rem` (`22px`) | `400` (`font-normal`) | Texto principal das publicações no feed e no compositor |
| `text-base` | `1rem` (`16px`) | `1.5rem` (`24px`) | `400` / `500` | Inputs de formulário (evita auto-zoom no iOS/Android), subtítulos de boas-vindas |
| `text-lg` | `1.125rem` (`18px`) | `1.5rem` (`24px`) | `600` (`font-semibold`) | Título da barra superior (AppBar) e títulos de modais de confirmação |
| `text-xl` | `1.25rem` (`20px`) | `1.625rem` (`26px`) | `600` (`font-semibold`) | Cabeçalhos de seção (Conta, Pedidos) |
| `text-2xl` | `1.5rem` (`24px`) | `1.875rem` (`30px`) | `600` (`font-semibold`) | Títulos de cartões informativos (Tela de Espera) |
| `text-title` | `1.875rem` (`30px`, mobile) a `2.25rem` (`36px`) | `1.15` | `600` (`tracking-[-0.025em]`) | Pergunta principal na tela de Boas-vindas ("Como você quer ser chamado?") |

---

## 5. Espaçamentos, Grid e Layout

### 5.1. Escala Base de Espaçamento

Baseada em múltiplos de `4px` (com passos finos de `2px` e `6px` para alinhamento interno de componentes):

| Token | Valor (`rem`) | Valor (`px`) | Aplicação Típica |
|---|---|---|---|
| `0.5` | `0.125rem` | `2px` | Espaço vertical entre cabeçalho do autor e texto da publicação |
| `1` | `0.25rem` | `4px` | Espaço interno mínimo em badges |
| `1.5` | `0.375rem` | `6px` | Gap entre elementos do cabeçalho (`Autor · 5 min`) e entre pílulas de reação |
| `2` | `0.5rem` | `8px` | Espaço entre parágrafos ou entre texto e cartão de link |
| `3` | `0.75rem` | `12px` | Padding interno de inputs, cartões compactos e itens de lista |
| `4` | `1rem` | `16px` | Padding interno padrão de cartões do feed e separação entre posts |
| `5` (`gutter`) | `1.25rem` | `20px` | Margem lateral padrão de telas de entrada/configuração no mobile |
| `6` | `1.5rem` | `24px` | Padding interno de modais e cartões de destaque |
| `8` | `2rem` | `32px` | Padding do cartão de Boas-vindas em telas maiores |
| `11` (`touch`) | `2.75rem` | `44px` | **Alvo mínimo obrigatório de toque** (altura/largura de botões e ações) |
| `13` (`cta`) | `3.25rem` | `52px` | Altura de botões principais de entrada ("Entrar", "Salvar minha conta") |

### 5.2. Regras de Layout e Responsividade

- **Largura mínima:** `360px` sem rolagem horizontal (`overflow-x-hidden`).
- **Coluna do Feed e Publicação:** largura de `100%` no celular, limitada a `max-w-xl` (`576px`) centralizada (`mx-auto`) em telas maiores.
- **Cartão de Boas-vindas / Espera / Restaurar:** largura `min(100%, 490px)` centralizada vertical e horizontalmente com padding externo de `20px` no mobile e `24px` no desktop.
- **Alvos de toque (`>= 44px`):** todo botão, pílula de reação, link "Já tenho conta", botão de apagar e item de navegação deve ter `min-h-11` (`44px`) e `min-w-11` (`44px`), usando área de clique expandida quando o ícone visual for menor.

---

## 6. Raios de Borda (`borderRadius`)

| Token Tailwind | Valor CSS | Equivalente (`px`) | Onde Usar |
|---|---|---|---|
| `rounded-sm` | `calc(var(--radius) - 4px)` | `6px` | Favicons, indicadores pequenos, chips internos |
| `rounded-md` | `calc(var(--radius) - 2px)` | `8px` | Botões secundários compactos, tooltips |
| `rounded-lg` | `var(--radius)` (`0.625rem`) | `10px` | Campos de texto (`input`, `textarea`), botões padrão |
| `rounded-xl` | `0.75rem` | `12px` | Cartões de publicação no feed, miniaturas e capas de link (YouTube/Instagram) |
| `rounded-2xl` | `1rem` | `16px` | Blocos agrupados de configuração (Conta), popovers |
| `rounded-card` | `1.375rem` | `22px` | Containers destacados e folhas inferiores (bottom sheets) |
| `rounded-3xl` | `1.75rem` (`28px` mobile / `32px` desktop) | `28px–32px` | Cartão principal de Boas-vindas, Espera e diálogos modais |
| `rounded-full` | `9999px` | Pílula / Círculo | Avatares de iniciais, pílulas de reação, botão flutuante `+` e botões CTA principais |

---

## 7. Sombras e Elevação (`boxShadow`)

| Token Tailwind | Definição CSS | Uso |
|---|---|---|
| `shadow-xs` | `0 1px 2px 0 rgb(0 0 0 / 0.04)` | Cartões do feed (opcional junto com `border-border/70`) e avatares |
| `shadow-card` | `0 8px 24px -4px rgb(35 30 30 / 0.06), 0 2px 6px -1px rgb(35 30 30 / 0.04)` | Cartões secundários sobre gradiente |
| `shadow-welcome` | `0 16px 40px 0 rgb(35 30 30 / 0.08)` | Cartão central das telas de Boas-vindas e Espera |
| `shadow-popover` | `0 6px 18px rgb(0 0 0 / 0.08), 0 2px 6px rgb(0 0 0 / 0.06)` | Menus de confirmação e avisos flutuantes |
| `shadow-fab` | `0 10px 24px -6px rgb(0 0 0 / 0.28), 0 4px 10px -2px rgb(0 0 0 / 0.16)` | Botão flutuante `+` (Publicar) |

---

## 8. Movimento e Transições

- **Transição padrão de cor/opacidade:** `150ms ease` (`transition-colors duration-150`).
- **Entrada de cartões, gavetas e telas (`ease-out-expo`):** `260ms cubic-bezier(0.22, 1, 0.36, 1)` ou `cubic-bezier(0.32, 0.72, 0, 1)`.
- **Esqueleto de carregamento (prévia de capa em até 3 s):** `animate-pulse` sobre `bg-muted`.
- **Acessibilidade de movimento:** Respeitar obrigatoriamente `@media (prefers-reduced-motion: reduce)` desativando animações de deslocamento e mantendo apenas transições instantâneas.

---

## 9. Padrões de Componentes (Mapeados para as 7 Telas)

### 9.1. Telas 1 e 2 — Boas-vindas e Espera (`SPEC.md` §5.1)
- **Fundo da tela:** Gradiente vertical `linear-gradient(to bottom, var(--surface-gradient-top), var(--surface-gradient-bottom))` ocupando `min-h-dvh`, com malha opcional de pontos sutis (`radial-gradient(circle, rgb(0 0 0 / 0.07) 1px, transparent 1px)` em grade de `24px × 24px`).
- **Cartão central:** `w-full max-w-[490px] rounded-3xl bg-card text-card-foreground p-7 sm:p-8 shadow-welcome border border-border/40`.
- **Campo de nome:** `h-12 w-full rounded-xl border border-input bg-background px-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`.
- **Botão primário ("Entrar"):** `w-full min-h-[52px] rounded-full bg-primary text-primary-foreground font-medium text-base px-7 py-3 shadow-xs hover:opacity-95 active:scale-[0.99] disabled:opacity-50`.
- **Link secundário ("Já tenho conta"):** Centralizado abaixo do botão, `inline-flex items-center justify-center min-h-11 px-4 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground`.
- **Estado de Espera:** Ícone/indicador discreto de relógio ou pulso, título em `text-2xl font-semibold`, texto explicativo em `text-base text-muted-foreground` ("Pedido enviado. Você entra assim que `<nome do admin>` aprovar.").

### 9.2. Tela 3 — Feed e Cartão de Publicação (`SPEC.md` §4.2, §8)
- **Barra superior (Header):** Fixa no topo (`sticky top-0 z-20 backdrop-blur-md bg-background/90 border-b border-border/70 h-14 px-4 flex items-center justify-between`). Mostra o nome do grupo à esquerda e acessos para "Pedidos" (se admin, com badge contador) e "Conta" à direita (todos com `min-h-11 min-w-11`).
- **Banner "Salve sua conta" (`SPEC.md` §5.4):** Exibido abaixo do cabeçalho após a primeira publicação enquanto a conta não tiver sido salva: `bg-warning-bg border-b border-warning/30 px-4 py-2.5 flex items-center justify-between gap-3 text-sm text-foreground`, com botão de ação rápida `min-h-11 px-3 font-semibold text-warning underline`.
- **Cartão de Publicação:**
  - Container: `rounded-xl border border-border/70 bg-card p-4 shadow-xs transition-colors`.
  - Linha de cabeçalho: `flex items-center gap-2.5`.
    - Avatar de iniciais: `h-9 w-9 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 shadow-xs` (usando uma das 7 cores determinísticas da §3.3).
    - Nome + Tempo: `flex min-w-0 flex-1 items-baseline gap-1.5`. Nome em `truncate text-sm font-semibold text-foreground`, separador `·` em `text-xs text-muted-foreground/50` (`aria-hidden="true"`), tempo relativo em `text-xs text-muted-foreground shrink-0`.
    - Botão apagar (apenas autor): `min-h-11 min-w-11 -mr-2 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10`.
  - Corpo do texto: `mt-2 text-message text-foreground whitespace-pre-wrap break-words [overflow-wrap:anywhere]`. Links no texto usam `text-accent underline underline-offset-4 hover:opacity-85`.
  - Estado de erro de envio (`SPEC.md` §5.2): Borda `border-destructive/50` e barra inferior clicável (`min-h-11 w-full text-left text-xs font-medium text-destructive flex items-center gap-1.5`) com o texto *"Não enviado. Toque para tentar de novo"*.

### 9.3. Capas e Cartões de Link (`SPEC.md` §4.2, §6)
- **Cartão com Imagem de Capa (YouTube / Instagram quando disponível):**
  - Container: `mt-2.5 block overflow-hidden rounded-xl border border-border/80 bg-muted/40 hover:border-border transition-colors`.
  - Moldura da imagem: `relative w-full aspect-video bg-muted overflow-hidden` (YouTube usa `aspect-video` `16:9`; Instagram usa `aspect-video` ou `aspect-[1.91/1]` com `object-cover`). Se a imagem falhar no carregamento (`onError`), degrada automaticamente para o Cartão Genérico.
  - Metadados abaixo da capa: `p-3 bg-card`.
    - Origem/Domínio: `text-xs font-medium text-muted-foreground truncate` (ex.: `youtube.com` ou `instagram.com`).
    - Título: `mt-0.5 text-sm font-semibold leading-5 text-foreground line-clamp-2`.
- **Cartão Genérico de Link (Outros domínios ou Instagram sem capa):**
  - Container com barra lateral (inspirado no preview compacto do Buzz): `mt-2.5 flex items-center gap-3 rounded-r-xl border-l-[3px] border-accent bg-muted/50 py-2.5 pl-3 pr-3.5 hover:bg-muted/80 transition-colors min-h-14`.
  - Conteúdo: domínio em `text-xs font-medium text-muted-foreground` e título (ou a própria URL limpa) em `text-sm font-medium text-foreground line-clamp-2 break-all`.
- **Esqueleto no Compositor (enquanto busca prévia por até 3 s):**
  - `mt-2.5 w-full rounded-xl border border-border/60 bg-muted/40 p-3 space-y-2` com bloco `aspect-video w-full rounded-lg animate-pulse bg-muted-foreground/10` e duas barras de texto pulsantes.

### 9.4. Barra de Reações e Contador de Comentários (`SPEC.md` §4.4, §8)
- **Container inferior do cartão:** `mt-3 pt-2 border-t border-border/50 flex flex-wrap items-center justify-between gap-2`.
- **Reações (`❤️` `👍` `😂` `😮` `🙏`):**
  - Grupo: `flex flex-wrap items-center gap-1`.
  - Pílula de reação (alvo de toque >= 44px): `inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full border px-2.5 text-xs font-medium leading-none transition-colors select-none`.
  - **Estado inativo (com ou sem contagem):** `border-border/70 bg-muted/60 text-foreground/90 hover:bg-muted`. Quando a contagem for `0`, o emoji pode aparecer levemente suavizado (`opacity-75 hover:opacity-100`) para permitir reação com 1 toque sem abrir menu extra, ou exibir um botão `+` (`min-h-11 min-w-11`) que revela os 5 emojis.
  - **Estado ativo (escolhido pelo usuário atual):** `border-accent/45 bg-accent/12 text-accent font-semibold`.
- **Botão / Contador de Comentários:**
  - `inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors`.

### 9.5. Tela 4 — Compositor e Botão Flutuante (`SPEC.md` §5.2, §5.3)
- **Botão Flutuante (`+`):** Fixo no canto inferior direito do Feed (`fixed bottom-5 right-5 z-30 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-fab flex items-center justify-center hover:opacity-95 active:scale-95 transition-transform`), respeitando `env(safe-area-inset-bottom)`.
- **Tela do Compositor:**
  - Barra superior com botão "Cancelar" (`min-h-11 px-3 text-sm text-muted-foreground`) e botão primário "Publicar" (`min-h-11 px-5 rounded-full bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-40`).
  - Área de texto: `w-full min-h-[140px] resize-none border-0 bg-transparent p-4 text-base text-foreground placeholder:text-muted-foreground/70 focus:outline-none`.
  - Área de prévia da capa logo abaixo do texto, com botão `×` (`min-h-11 min-w-11`) caso o usuário queira remover o link.

### 9.6. Tela 5 — Publicação e Comentários (`SPEC.md` §4.3, §8)
- **Post principal no topo:** Mesmo visual do cartão do feed, porém sem truncar texto longo e com destaque sutil de separação (`border-b border-border pb-4`).
- **Lista de comentários (1 nível):**
  - Cada comentário: `py-3 px-4 border-b border-border/50 flex gap-3`.
  - Avatar `sm` (`h-7 w-7 text-2xs` ou `h-8 w-8 text-xs`), cabeçalho `Nome · tempo` e texto em `text-sm leading-5 text-foreground`, mais botão de apagar (`min-h-11 min-w-11`) se for do próprio autor.
- **Barra de comentário fixa embaixo:**
  - `sticky bottom-0 z-20 bg-background/95 backdrop-blur border-t border-border p-2.5 pb-[ max(0.625rem, env(safe-area-inset-bottom)) ] flex items-end gap-2`.
  - Input expansível (`min-h-11 max-h-28 rounded-2xl border border-input bg-muted/40 px-3.5 py-2.5 text-base`) + botão "Enviar" (`min-h-11 px-4 rounded-full bg-primary text-primary-foreground text-sm font-medium shrink-0`).

### 9.7. Tela 6 — Conta e Backup com Senha (`SPEC.md` §5.4, §8)
- **Bloco de perfil:** Avatar grande (`h-14 w-14 text-lg`) + campo para editar o próprio nome + botão "Salvar nome" (`min-h-11`).
- **Cartão "Salvar minha conta":**
  - Superfície destacada `rounded-2xl border border-border bg-card p-5 space-y-4`.
  - Aviso obrigatório em destaque (`rounded-xl bg-warning-bg border border-warning/30 p-3.5 text-sm font-medium text-foreground leading-relaxed`):
    > *"Sem este arquivo e a senha, não é possível recuperar a conta se você trocar ou perder o aparelho."*
  - Dois campos de senha (`type="password"`, `h-11 rounded-lg border border-input px-3 text-base`) + botão "Baixar minha-conta.txt" (`w-full min-h-12 rounded-full bg-primary text-primary-foreground font-medium`).
- **Botão "Sair":** `w-full min-h-11 rounded-xl border border-destructive/40 text-destructive font-medium hover:bg-destructive/10`, abrindo confirmação que exige ter salvo a conta.

### 9.8. Tela 7 — Pedidos do Administrador (`SPEC.md` §4.7, §5.5)
- **Ação no topo:** Botão "Copiar link de convite" (`w-full sm:w-auto min-h-11 px-4 rounded-xl bg-secondary text-secondary-foreground font-medium text-sm flex items-center justify-center gap-2`).
- **Item da lista de pedidos:** `flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card p-3.5`.
  - Esquerda: Avatar de iniciais (`h-10 w-10`) + nome solicitado (`text-base font-semibold text-foreground`) + tempo do pedido (`text-xs text-muted-foreground`).
  - Direita: Botão "Aprovar" (`min-h-11 px-5 rounded-full bg-primary text-primary-foreground text-sm font-medium`) e ação secundária "Ignorar" (`min-h-11 px-3 rounded-lg text-sm text-muted-foreground hover:bg-muted`).

---

## 10. Tokens Prontos para o Tailwind CSS (Implementação em T1)

### 10.1. Folha de Estilo Base (`src/index.css` ou `src/globals.css`)

```css
@layer base {
  :root {
    --radius: 0.625rem;
    --type-rem: 1rem;

    /* Superfícies e Texto — Tema Claro (inspirado em Buzz Light) */
    --background: 0 0% 100%;
    --foreground: 213 13% 14%;
    --card: 0 0% 100%;
    --card-foreground: 213 13% 14%;
    --popover: 0 0% 100%;
    --popover-foreground: 213 13% 14%;

    /* Ações e Destaques */
    --primary: 210 12% 16%;
    --primary-foreground: 0 0% 100%;
    --secondary: 220 14% 96%;
    --secondary-foreground: 213 13% 14%;
    --muted: 240 5% 96%;
    --muted-foreground: 0 0% 39%;
    --accent: 228 74% 52%;
    --accent-foreground: 0 0% 100%;
    --destructive: 358 65% 49%;
    --destructive-foreground: 0 0% 100%;

    /* Bordas e Foco */
    --border: 220 13% 91%;
    --input: 216 12% 84%;
    --ring: 228 74% 52%;

    /* Estados e Atmosfera Buzz */
    --status-success: #1a7f37;
    --status-warning: #9a6700;
    --status-warning-bg: rgba(154, 103, 0, 0.08);
    --surface-gradient-top: #e6e6b6;
    --surface-gradient-bottom: #c4d0da;
    --welcome-accent: #d7d72e;
    --backup-ink: #717106;
  }

  .dark {
    /* Superfícies e Texto — Tema Escuro (inspirado em Buzz Dark) */
    --background: 0 0% 10.2%;
    --foreground: 212 35% 93%;
    --card: 218 11% 15%;
    --card-foreground: 212 35% 93%;
    --popover: 220 13% 18%;
    --popover-foreground: 212 35% 93%;

    /* Ações e Destaques */
    --primary: 212 35% 93%;
    --primary-foreground: 0 0% 10.2%;
    --secondary: 219 13% 20%;
    --secondary-foreground: 212 35% 93%;
    --muted: 225 9% 17%;
    --muted-foreground: 218 11% 65%;
    --accent: 213 94% 68%;
    --accent-foreground: 220 23% 5%;
    --destructive: 0 91% 71%;
    --destructive-foreground: 0 19% 8%;

    /* Bordas e Foco */
    --border: 212 12% 21%;
    --input: 215 13% 26%;
    --ring: 213 94% 68%;

    /* Estados e Atmosfera Buzz Dark */
    --status-success: #3fb950;
    --status-warning: #d29922;
    --status-warning-bg: rgba(210, 153, 34, 0.12);
    --surface-gradient-top: #4a4616;
    --surface-gradient-bottom: #0a1423;
    --welcome-accent: #d7d72e;
    --backup-ink: #e0e0b0;
  }

  * {
    border-color: hsl(var(--border));
  }

  html.dark {
    color-scheme: dark;
  }

  body {
    background-color: hsl(var(--background));
    color: hsl(var(--foreground));
    font-family: "Inter Variable", Inter, "Avenir Next", "Segoe UI", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
    font-variant-emoji: unicode;
  }

  button:not(:disabled),
  a[href],
  [role="button"]:not([aria-disabled="true"]) {
    cursor: pointer;
  }
}

.bg-buzz-gradient {
  background-image: linear-gradient(
    to bottom,
    var(--surface-gradient-top),
    var(--surface-gradient-bottom)
  );
}
```

### 10.2. Configuração do Tailwind (`tailwind.config.js` / `tailwind.config.ts`)

```js
/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Inter Variable"',
          "Inter",
          '"Avenir Next"',
          '"Segoe UI"',
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      fontSize: {
        "2xs": ["calc(var(--type-rem) * 0.6875)", { lineHeight: "0.875rem" }],
        message: ["calc(var(--type-rem) * 0.9375)", { lineHeight: "1.375rem" }],
        title: [
          "calc(var(--type-rem) * 1.875)",
          { lineHeight: "1.15", letterSpacing: "-0.025em" },
        ],
      },
      borderRadius: {
        sm: "calc(var(--radius) - 4px)",
        md: "calc(var(--radius) - 2px)",
        lg: "var(--radius)",
        xl: "0.75rem",
        "2xl": "1rem",
        card: "1.375rem",
        "3xl": "1.75rem",
      },
      spacing: {
        4.5: "1.125rem",
        11: "2.75rem", // 44px — alvo de toque mínimo
        13: "3.25rem", // 52px — altura de CTA principal
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgb(0 0 0 / 0.04)",
        card: "0 8px 24px -4px rgb(35 30 30 / 0.06), 0 2px 6px -1px rgb(35 30 30 / 0.04)",
        welcome: "0 16px 40px 0 rgb(35 30 30 / 0.08)",
        popover: "0 6px 18px rgb(0 0 0 / 0.08), 0 2px 6px rgb(0 0 0 / 0.06)",
        fab: "0 10px 24px -6px rgb(0 0 0 / 0.28), 0 4px 10px -2px rgb(0 0 0 / 0.16)",
      },
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        success: "var(--status-success)",
        warning: {
          DEFAULT: "var(--status-warning)",
          bg: "var(--status-warning-bg)",
        },
        welcome: "var(--welcome-accent)",
        "backup-ink": "var(--backup-ink)",
      },
    },
  },
  plugins: [],
};
```
