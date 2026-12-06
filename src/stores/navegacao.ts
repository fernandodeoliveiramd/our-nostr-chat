import { create } from "zustand";
import { montarTextoCompartilhado } from "../nostr/links";

export type RotaTela =
  | "boas-vindas"
  | "espera"
  | "feed"
  | "compositor"
  | "publicacao"
  | "conta"
  | "pedidos";

export const ROTAS_TELAS: ReadonlyArray<{
  id: RotaTela;
  titulo: string;
  caminho: string;
}> = [
  { id: "boas-vindas", titulo: "Boas-vindas", caminho: "/boas-vindas" },
  { id: "espera", titulo: "Espera", caminho: "/espera" },
  { id: "feed", titulo: "Feed", caminho: "/feed" },
  { id: "compositor", titulo: "Compositor", caminho: "/compositor" },
  { id: "publicacao", titulo: "Publicação", caminho: "/publicacao" },
  { id: "conta", titulo: "Conta", caminho: "/conta" },
  { id: "pedidos", titulo: "Pedidos", caminho: "/pedidos" },
];

function resolverRotaInicial(): RotaTela {
  if (typeof window === "undefined") return "boas-vindas";
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/compartilhar") return "compositor";
  if (/^\/publicacao\/[0-9a-f]{64}$/i.test(path)) return "publicacao";
  const encontrada = ROTAS_TELAS.find((r) => r.caminho === path);
  if (encontrada) return encontrada.id;
  return "boas-vindas";
}

function resolverPublicacaoInicial(): string | null {
  if (typeof window === "undefined") return null;
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const match = /^\/publicacao\/([0-9a-f]{64})$/i.exec(path);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Compartilhar de outro app (SPEC §5.3): lê `title`, `text` e `url` da query de `/compartilhar`,
 * monta o texto do compositor e limpa a query da barra de endereço.
 */
function lerCompartilhadoInicial(): string | null {
  if (typeof window === "undefined") return null;
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path !== "/compartilhar") return null;
  const params = new URLSearchParams(window.location.search);
  const texto = montarTextoCompartilhado({
    title: params.get("title"),
    text: params.get("text"),
    url: params.get("url"),
  });
  window.history.replaceState(null, "", `/compositor${window.location.hash}`);
  return texto || null;
}

export type PreferenciaTema = "auto" | "claro" | "escuro";
export const CHAVE_TEMA = "cliente-nostr:tema";

/** Qual aparência usar, dada a escolha da pessoa e a preferência do sistema. */
export function resolverTema(
  preferencia: PreferenciaTema,
  sistemaEscuro: boolean,
): "claro" | "escuro" {
  if (preferencia === "claro" || preferencia === "escuro") return preferencia;
  return sistemaEscuro ? "escuro" : "claro";
}

function lerPreferenciaTema(): PreferenciaTema {
  if (typeof window === "undefined") return "auto";
  try {
    const salvo = window.localStorage.getItem(CHAVE_TEMA);
    if (salvo === "escuro" || salvo === "claro") return salvo;
  } catch {
    // Sem armazenamento local: segue o sistema
  }
  return "auto";
}

function sistemaPrefereEscuro(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function aplicarClasseTema(tema: "claro" | "escuro") {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", tema === "escuro");
}

interface EstadoNavegacao {
  telaAtual: RotaTela;
  /** Escolha da pessoa em "Aparência": automático segue o sistema. */
  preferenciaTema: PreferenciaTema;
  /** Aparência efetivamente aplicada. */
  tema: "claro" | "escuro";
  /** Texto vindo de "Compartilhar" de outro app, para pré-preencher o compositor. */
  textoCompartilhado: string | null;
  limparTextoCompartilhado: () => void;
  /** Publicação aberta na tela "Publicação" (espelhada em `/publicacao/<id>`). */
  publicacaoAtualId: string | null;
  /** Posição de rolagem do feed ao abrir uma publicação, para voltar ao mesmo ponto. */
  rolagemFeed: number | null;
  irPara: (tela: RotaTela) => void;
  /** Troca de tela sem criar entrada no histórico (redirecionamentos de guarda). */
  substituirPara: (tela: RotaTela) => void;
  /** Volta uma tela no histórico do app; sem histórico interno, vai para o feed. */
  voltar: () => void;
  abrirPublicacao: (id: string) => void;
  limparRolagemFeed: () => void;
  definirPreferenciaTema: (preferencia: PreferenciaTema) => void;
}

const preferenciaInicial = lerPreferenciaTema();
const temaInicial = resolverTema(preferenciaInicial, sistemaPrefereEscuro());
aplicarClasseTema(temaInicial);

export const useNavegacaoStore = create<EstadoNavegacao>((set, get) => ({
  telaAtual: resolverRotaInicial(),
  preferenciaTema: preferenciaInicial,
  tema: temaInicial,
  textoCompartilhado: lerCompartilhadoInicial(),
  limparTextoCompartilhado: () => set({ textoCompartilhado: null }),
  publicacaoAtualId: resolverPublicacaoInicial(),
  rolagemFeed: null,
  abrirPublicacao: (id) => {
    const idLimpo = id.trim().toLowerCase();
    const rolagem =
      typeof window !== "undefined" && get().telaAtual === "feed"
        ? window.scrollY
        : null;
    if (typeof window !== "undefined") {
      const hash = window.location.hash;
      window.history.pushState(
        { tela: "publicacao", publicacaoId: idLimpo },
        "",
        `/publicacao/${idLimpo}${hash}`,
      );
    }
    set({
      telaAtual: "publicacao",
      publicacaoAtualId: idLimpo,
      rolagemFeed: rolagem,
    });
  },
  limparRolagemFeed: () => set({ rolagemFeed: null }),
  irPara: (tela) => {
    const info = ROTAS_TELAS.find((r) => r.id === tela);
    if (typeof window !== "undefined" && info) {
      const hash = window.location.hash;
      window.history.pushState({ tela }, "", `${info.caminho}${hash}`);
    }
    set({ telaAtual: tela });
  },
  substituirPara: (tela) => {
    const info = ROTAS_TELAS.find((r) => r.id === tela);
    if (typeof window !== "undefined" && info) {
      const hash = window.location.hash;
      // Mantém o `state` da entrada atual: só `irPara` marca entradas internas
      window.history.replaceState(
        window.history.state,
        "",
        `${info.caminho}${hash}`,
      );
    }
    set({ telaAtual: tela });
  },
  voltar: () => {
    // Entradas criadas por `irPara` carregam `state.tela`; a primeira entrada não
    if (typeof window !== "undefined" && window.history.state?.tela) {
      window.history.back();
      return;
    }
    get().substituirPara("feed");
  },
  definirPreferenciaTema: (preferencia) => {
    if (typeof window !== "undefined") {
      try {
        if (preferencia === "auto") window.localStorage.removeItem(CHAVE_TEMA);
        else window.localStorage.setItem(CHAVE_TEMA, preferencia);
      } catch {
        // Sem armazenamento local: vale só nesta sessão
      }
    }
    const tema = resolverTema(preferencia, sistemaPrefereEscuro());
    aplicarClasseTema(tema);
    set({ preferenciaTema: preferencia, tema });
  },
}));

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    useNavegacaoStore.setState({
      telaAtual: resolverRotaInicial(),
      publicacaoAtualId: resolverPublicacaoInicial(),
    });
  });
}

if (typeof window !== "undefined" && window.matchMedia) {
  // No modo automático, acompanha o sistema quando ele muda de claro para escuro
  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener?.("change", (e) => {
      if (useNavegacaoStore.getState().preferenciaTema !== "auto") return;
      const tema = resolverTema("auto", e.matches);
      aplicarClasseTema(tema);
      useNavegacaoStore.setState({ tema });
    });
}
