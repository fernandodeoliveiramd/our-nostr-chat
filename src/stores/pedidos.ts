import { create } from "zustand";
import { CONFIG } from "../config";
import {
  ErroSemConexao,
  type PedidoEntrada,
  aprovarMembroGrupo,
  assinarRelay,
  buscarMembrosGrupo,
  buscarPedidosEntrada,
  buscarPerfisMembros,
  criarFiltroPedidos,
  extrairPedidoEntrada,
  removerMembroGrupo,
} from "../nostr";
import { useFeedStore } from "./feed";

const CHAVE_IGNORADOS = "cliente-nostr:pedidos-ignorados";

function lerIgnoradosSalvos(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const bruto = window.localStorage.getItem(CHAVE_IGNORADOS);
    if (!bruto) return [];
    const lista = JSON.parse(bruto);
    if (Array.isArray(lista)) {
      return lista.filter((item): item is string => typeof item === "string");
    }
    return [];
  } catch {
    return [];
  }
}

function salvarIgnorados(pubkeys: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHAVE_IGNORADOS, JSON.stringify(pubkeys));
  } catch {
    // Ignora falha de armazenamento local
  }
}

export function montarLinkConvite(origem?: string): string {
  const base =
    origem !== undefined
      ? origem.replace(/\/+$/, "")
      : typeof window !== "undefined"
        ? window.location.origin
        : "";
  return `${base}/#convite=${encodeURIComponent(CONFIG.codigoConvite)}`;
}

interface EstadoPedidos {
  membros: string[];
  perfisMembros: Record<string, string>;
  todosPedidos: PedidoEntrada[];
  ignorados: string[];
  carregando: boolean;
  aprovandoPubkey: string | null;
  removendoPubkey: string | null;
  erro: string | null;
  semConexao: boolean;
  carregar: () => Promise<void>;
  iniciarAssinatura: () => () => void;
  aprovar: (pubkey: string) => Promise<boolean>;
  removerMembro: (pubkey: string) => Promise<boolean>;
  ignorar: (pubkey: string) => void;
  obterPedidosPendentes: () => PedidoEntrada[];
  resetarParaTeste: () => void;
}

export const usePedidosStore = create<EstadoPedidos>((set, get) => ({
  membros: [],
  perfisMembros: {},
  todosPedidos: [],
  ignorados: lerIgnoradosSalvos(),
  carregando: false,
  aprovandoPubkey: null,
  removendoPubkey: null,
  erro: null,
  semConexao: false,

  carregar: async () => {
    set({ carregando: true, erro: null, semConexao: false });
    try {
      const [membros, pedidos] = await Promise.all([
        buscarMembrosGrupo(CONFIG.adminPubkey),
        buscarPedidosEntrada(),
      ]);
      set({
        membros,
        todosPedidos: pedidos,
        carregando: false,
      });
      if (membros.length > 0) {
        try {
          const perfis = await buscarPerfisMembros(membros);
          set((estado) => ({
            perfisMembros: { ...estado.perfisMembros, ...perfis },
          }));
        } catch {
          // Perfis são complementares; não bloqueia a tela de pedidos
        }
      }
    } catch (erro) {
      set({
        carregando: false,
        semConexao: erro instanceof ErroSemConexao,
        erro:
          erro instanceof Error
            ? erro.message
            : "Não foi possível carregar os pedidos de entrada.",
      });
    }
  },

  iniciarAssinatura: () => {
    const sub = assinarRelay(criarFiltroPedidos({ limit: 100 }), {
      aoReceberEvento: (evt) => {
        const pedido = extrairPedidoEntrada(evt);
        if (!pedido) return;
        set((estado) => {
          const existente = estado.todosPedidos.find(
            (p) => p.pubkey === pedido.pubkey,
          );
          if (existente && existente.created_at > pedido.created_at) {
            return estado;
          }
          const semAnterior = estado.todosPedidos.filter(
            (p) => p.pubkey !== pedido.pubkey,
          );
          const atualizados = [pedido, ...semAnterior].sort(
            (a, b) => b.created_at - a.created_at,
          );
          return { todosPedidos: atualizados };
        });
      },
    });
    return () => {
      sub.close();
    };
  },

  aprovar: async (pubkey) => {
    const pubkeyLimpa = pubkey.trim().toLowerCase();
    if (!pubkeyLimpa || get().aprovandoPubkey || get().removendoPubkey) {
      return false;
    }

    set({ aprovandoPubkey: pubkeyLimpa, erro: null });
    try {
      const listaAtualizada = await aprovarMembroGrupo(
        pubkeyLimpa,
        CONFIG.adminPubkey,
      );
      set({
        membros: listaAtualizada,
        aprovandoPubkey: null,
        erro: null,
      });
      useFeedStore.getState().atualizarMembros(listaAtualizada);
      return true;
    } catch (erro) {
      set({
        aprovandoPubkey: null,
        erro:
          erro instanceof Error
            ? erro.message
            : "Não foi possível aprovar este pedido agora.",
      });
      return false;
    }
  },

  removerMembro: async (pubkey) => {
    const pubkeyLimpa = pubkey.trim().toLowerCase();
    if (!pubkeyLimpa || get().aprovandoPubkey || get().removendoPubkey) {
      return false;
    }

    set({ removendoPubkey: pubkeyLimpa, erro: null });
    try {
      const listaAtualizada = await removerMembroGrupo(
        pubkeyLimpa,
        CONFIG.adminPubkey,
      );
      set({
        membros: listaAtualizada,
        removendoPubkey: null,
        erro: null,
      });
      useFeedStore.getState().atualizarMembros(listaAtualizada);
      return true;
    } catch (erro) {
      set({
        removendoPubkey: null,
        erro:
          erro instanceof Error
            ? erro.message
            : "Não foi possível remover este membro agora.",
      });
      return false;
    }
  },

  ignorar: (pubkey) => {
    const pubkeyLimpa = pubkey.trim().toLowerCase();
    if (!pubkeyLimpa) return;
    const novosIgnorados = Array.from(
      new Set([...get().ignorados, pubkeyLimpa]),
    );
    salvarIgnorados(novosIgnorados);
    set({ ignorados: novosIgnorados });
  },

  obterPedidosPendentes: () => {
    const { todosPedidos, membros, ignorados } = get();
    const conjMembros = new Set(membros.map((m) => m.toLowerCase()));
    const conjIgnorados = new Set(ignorados.map((i) => i.toLowerCase()));
    if (CONFIG.adminPubkey) {
      conjMembros.add(CONFIG.adminPubkey.toLowerCase());
    }
    const codigoEsperado = CONFIG.codigoConvite.trim();
    return todosPedidos.filter((pedido) => {
      const pk = pedido.pubkey.toLowerCase();
      if (conjMembros.has(pk) || conjIgnorados.has(pk)) return false;
      if (codigoEsperado && pedido.convite.trim() !== codigoEsperado) {
        return false;
      }
      return true;
    });
  },

  resetarParaTeste: () => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(CHAVE_IGNORADOS);
      } catch {
        // Ignorado
      }
    }
    set({
      membros: [],
      perfisMembros: {},
      todosPedidos: [],
      ignorados: [],
      carregando: false,
      aprovandoPubkey: null,
      removendoPubkey: null,
      erro: null,
      semConexao: false,
    });
  },
}));
