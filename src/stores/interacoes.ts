import type { Event, VerifiedEvent } from "nostr-tools/pure";
import type { SubCloser } from "nostr-tools/pool";
import { create } from "zustand";
import {
  type ApagadosPorAutor,
  type EmojiReacao,
  ErroSemConexao,
  KIND_PUBLICACAO,
  KIND_REACAO,
  type StatusEnvioPublicacao,
  apagarEvento,
  assinarEvento,
  assinarRelay,
  buscarEventos,
  criarFiltroInteracoesLote,
  criarInputEventoApagar,
  criarInputEventoComentario,
  criarInputEventoReacao,
  ehEmojiReacao,
  idAlvoDaReacao,
  idRaizDoComentario,
  obterPubkey,
  obterRelayUrl,
  publicarEventoAssinado,
  resumirReacoes,
} from "../nostr";
import { useContaStore } from "./conta";

export const TAMANHO_LOTE_INTERACOES = 50;
const FOLGA_ASSINATURA_SEGUNDOS = 60;

export const MSG_ERRO_INTERACOES =
  "Não foi possível carregar os comentários e reações.";
export const MSG_ERRO_REACAO = "Não foi possível enviar sua reação.";

export interface AlvoPublicacao {
  id: string;
  pubkey: string;
}

function clonarApagados(origem: ApagadosPorAutor): ApagadosPorAutor {
  const novo: ApagadosPorAutor = new Map();
  for (const [autor, ids] of origem.entries()) novo.set(autor, new Set(ids));
  return novo;
}

function ehInteracao(evt: Event): boolean {
  if (evt.kind === KIND_REACAO) return idAlvoDaReacao(evt) !== null;
  if (evt.kind === KIND_PUBLICACAO) return idRaizDoComentario(evt) !== null;
  return false;
}

async function obterPubkeyLocal(): Promise<string | null> {
  const pk = useContaStore.getState().pubkey ?? (await obterPubkey());
  return pk ? pk.trim().toLowerCase() : null;
}

interface EstadoInteracoes {
  membros: string[];
  eventos: Record<string, Event>;
  apagados: ApagadosPorAutor;
  statusComentarios: Record<string, StatusEnvioPublicacao>;
  assinados: Record<string, VerifiedEvent>;
  reacaoEmAndamento: Record<string, boolean>;
  buscados: Record<string, true>;
  erro: string | null;
  semConexao: boolean;
  /** Descarta o que não é de membro ou não é comentário/reação; deduplica por id. */
  adicionarEventos: (eventos: Event[], membros?: string[]) => void;
  registrarApagados: (pubkey: string, ids: string[]) => void;
  sincronizar: (idsPublicacoes: string[], membros: string[]) => Promise<void>;
  encerrarAssinatura: () => void;
  enviarComentario: (
    post: AlvoPublicacao,
    texto: string,
  ) => Promise<StatusEnvioPublicacao>;
  tentarNovamenteComentario: (idComentario: string) => Promise<boolean>;
  apagarComentario: (idComentario: string) => Promise<boolean>;
  alternarReacao: (post: AlvoPublicacao, emoji: EmojiReacao) => Promise<boolean>;
  resetarParaTeste: () => void;
}

let assinaturaAtiva: SubCloser | null = null;
let chaveAssinaturaAtiva = "";

function estadoInicial() {
  return {
    membros: [] as string[],
    eventos: {} as Record<string, Event>,
    apagados: new Map() as ApagadosPorAutor,
    statusComentarios: {} as Record<string, StatusEnvioPublicacao>,
    assinados: {} as Record<string, VerifiedEvent>,
    reacaoEmAndamento: {} as Record<string, boolean>,
    buscados: {} as Record<string, true>,
    erro: null as string | null,
    semConexao: false,
  };
}

export const useInteracoesStore = create<EstadoInteracoes>((set, get) => ({
  ...estadoInicial(),

  adicionarEventos: (eventos, membrosParam) => {
    const conjunto = new Set(
      (membrosParam ?? get().membros).map((m) => m.toLowerCase()),
    );
    const aceitos = eventos.filter(
      (e) => conjunto.has(e.pubkey.toLowerCase()) && ehInteracao(e),
    );
    if (aceitos.length === 0) return;
    set((estado) => {
      const novos = { ...estado.eventos };
      let mudou = false;
      for (const e of aceitos) {
        const id = e.id.toLowerCase();
        if (novos[id]) continue;
        novos[id] = e;
        mudou = true;
      }
      return mudou ? { eventos: novos } : {};
    });
  },

  registrarApagados: (pubkey, ids) => {
    const pk = pubkey.toLowerCase();
    set((estado) => {
      const mapa = clonarApagados(estado.apagados);
      let conj = mapa.get(pk);
      if (!conj) {
        conj = new Set();
        mapa.set(pk, conj);
      }
      for (const id of ids) conj.add(id.toLowerCase());
      return { apagados: mapa };
    });
  },

  sincronizar: async (idsPublicacoes, membros) => {
    const ids = Array.from(new Set(idsPublicacoes.map((i) => i.toLowerCase())));
    if (ids.length === 0 || membros.length === 0) return;
    set({ membros });

    const pendentes = ids.filter((id) => !get().buscados[id]);
    for (let i = 0; i < pendentes.length; i += TAMANHO_LOTE_INTERACOES) {
      const lote = pendentes.slice(i, i + TAMANHO_LOTE_INTERACOES);
      try {
        const recebidos = await buscarEventos(
          criarFiltroInteracoesLote(lote, membros),
        );
        get().adicionarEventos(recebidos, membros);
        set((estado) => {
          const buscados = { ...estado.buscados };
          for (const id of lote) buscados[id] = true;
          return { buscados, erro: null, semConexao: false };
        });
      } catch (erro) {
        // Falha aqui nunca esvazia o feed: só sinaliza o aviso.
        set({
          erro: MSG_ERRO_INTERACOES,
          semConexao: erro instanceof ErroSemConexao,
        });
        break;
      }
    }

    // Uma assinatura viva para as publicações carregadas; reabre se o conjunto mudar.
    const chave = [...ids].sort().join(",");
    if (chave === chaveAssinaturaAtiva && assinaturaAtiva) return;
    get().encerrarAssinatura();
    const desde =
      Math.floor(Date.now() / 1000) - FOLGA_ASSINATURA_SEGUNDOS;
    try {
      assinaturaAtiva = assinarRelay(
        criarFiltroInteracoesLote(ids, membros, { since: desde }),
        { aoReceberEvento: (evt) => get().adicionarEventos([evt], membros) },
      );
      chaveAssinaturaAtiva = chave;
    } catch {
      assinaturaAtiva = null;
      chaveAssinaturaAtiva = "";
    }
  },

  encerrarAssinatura: () => {
    assinaturaAtiva?.close();
    assinaturaAtiva = null;
    chaveAssinaturaAtiva = "";
  },

  enviarComentario: async (post, texto) => {
    const input = criarInputEventoComentario(
      texto,
      post.id,
      post.pubkey,
      obterRelayUrl(),
    );
    const assinado = await assinarEvento(input);
    const id = assinado.id.toLowerCase();

    // Aparece na hora (otimista)
    set((estado) => ({
      eventos: { ...estado.eventos, [id]: assinado },
      assinados: { ...estado.assinados, [id]: assinado },
      statusComentarios: { ...estado.statusComentarios, [id]: "enviando" },
    }));

    const ok = await get().tentarNovamenteComentario(id);
    return ok ? "enviado" : "erro";
  },

  tentarNovamenteComentario: async (idComentario) => {
    const id = idComentario.toLowerCase();
    const assinado = get().assinados[id];
    if (!assinado) return false;
    set((estado) => ({
      statusComentarios: { ...estado.statusComentarios, [id]: "enviando" },
    }));
    try {
      await publicarEventoAssinado(assinado);
      set((estado) => ({
        statusComentarios: { ...estado.statusComentarios, [id]: "enviado" },
      }));
      return true;
    } catch {
      set((estado) => ({
        statusComentarios: { ...estado.statusComentarios, [id]: "erro" },
      }));
      return false;
    }
  },

  apagarComentario: async (idComentario) => {
    const id = idComentario.toLowerCase();
    const pubkeyLocal = await obterPubkeyLocal();
    const evt = get().eventos[id];
    if (!pubkeyLocal || !evt) return false;
    if (evt.pubkey.toLowerCase() !== pubkeyLocal) {
      throw new Error("Você só pode apagar seus próprios comentários.");
    }
    get().registrarApagados(pubkeyLocal, [id]);
    try {
      await apagarEvento(id);
      set({ erro: null, semConexao: false });
      return true;
    } catch (erro) {
      set((estado) => {
        const mapa = clonarApagados(estado.apagados);
        mapa.get(pubkeyLocal)?.delete(id);
        return {
          apagados: mapa,
          semConexao: erro instanceof ErroSemConexao,
          erro: "Não foi possível apagar o comentário. Verifique sua conexão e tente de novo.",
        };
      });
      return false;
    }
  },

  alternarReacao: async (post, emoji) => {
    const idPost = post.id.toLowerCase();
    if (get().reacaoEmAndamento[idPost]) return false;
    if (!ehEmojiReacao(emoji)) return false;
    set((estado) => ({
      reacaoEmAndamento: { ...estado.reacaoEmAndamento, [idPost]: true },
    }));

    let idNova: string | null = null;
    let idAnterior: string | null = null;
    let pubkeyAnterior = "";
    let exclusaoPublicada = false;

    try {
      const pubkeyLocal = await obterPubkeyLocal();
      if (!pubkeyLocal) return false;

      const { porAutor } = resumirReacoes(
        Object.values(get().eventos),
        idPost,
        [...get().membros, pubkeyLocal],
        get().apagados,
      );
      const atual = porAutor.get(pubkeyLocal) ?? null;

      const eventoApagar = atual
        ? await assinarEvento(criarInputEventoApagar(atual.id))
        : null;
      // created_at estritamente maior que o da reação anterior, para a nova ser "a mais recente"
      const eventoNovo =
        atual?.emoji === emoji
          ? null
          : await assinarEvento(
              criarInputEventoReacao(
                emoji,
                idPost,
                post.pubkey,
                Math.max(
                  Math.floor(Date.now() / 1000),
                  (atual?.created_at ?? 0) + 1,
                ),
              ),
            );

      idAnterior = atual?.id ?? null;
      pubkeyAnterior = pubkeyLocal;
      idNova = eventoNovo?.id.toLowerCase() ?? null;

      // Interface otimista
      if (idAnterior) get().registrarApagados(pubkeyLocal, [idAnterior]);
      if (eventoNovo && idNova) {
        set((estado) => ({
          eventos: { ...estado.eventos, [idNova!]: eventoNovo },
        }));
      }

      if (eventoApagar) {
        await publicarEventoAssinado(eventoApagar);
        exclusaoPublicada = true;
      }
      if (eventoNovo) await publicarEventoAssinado(eventoNovo);
      set({ erro: null, semConexao: false });
      return true;
    } catch (erro) {
      // Reverte o que não chegou ao relay
      set((estado) => {
        const eventos = { ...estado.eventos };
        if (idNova) delete eventos[idNova];
        let apagados = estado.apagados;
        if (idAnterior && !exclusaoPublicada) {
          apagados = clonarApagados(estado.apagados);
          apagados.get(pubkeyAnterior)?.delete(idAnterior);
        }
        return {
          eventos,
          apagados,
          erro: MSG_ERRO_REACAO,
          semConexao: erro instanceof ErroSemConexao,
        };
      });
      return false;
    } finally {
      set((estado) => ({
        reacaoEmAndamento: { ...estado.reacaoEmAndamento, [idPost]: false },
      }));
    }
  },

  resetarParaTeste: () => {
    get().encerrarAssinatura();
    set(estadoInicial());
  },
}));
