import { create } from "zustand";
import { CONFIG } from "../config";
import {
  ErroSemConexao,
  KIND_APAGAR,
  KIND_PERFIL,
  KIND_PUBLICACAO,
  type PublicacaoFeed,
  apagarEvento,
  assinarEvento,
  assinarMembrosGrupo,
  assinarRelay,
  buscarEventoUnico,
  buscarIdsApagadosPorAutor,
  buscarMembrosGrupo,
  buscarPaginaFeedPaginada,
  buscarPerfisMembros,
  criarFiltroApagados,
  criarFiltroFeed,
  criarFiltroPerfis,
  criarInputEventoPublicacao,
  ehPublicacaoRaiz,
  extrairIdsApagadosDeEvento,
  extrairNomeDeEventoPerfil,
  obterPubkey,
  publicarEventoAssinado,
} from "../nostr";
import { useContaStore } from "./conta";
import { useInteracoesStore } from "./interacoes";
import { useNavegacaoStore } from "./navegacao";

export const TAMANHO_PAGINA_FEED = 20;
export const NOME_CARREGANDO_PERFIL = "…";

function ordenarEDeduplicarPublicacoes(
  lista: PublicacaoFeed[],
): PublicacaoFeed[] {
  const porId = new Map<string, PublicacaoFeed>();
  for (const item of lista) {
    const idNormalizado = item.id.toLowerCase();
    const existente = porId.get(idNormalizado);
    if (!existente) {
      porId.set(idNormalizado, { ...item, id: idNormalizado });
    } else {
      // Se já existia como otimista, preserva o status mais atualizado
      porId.set(idNormalizado, {
        ...existente,
        ...item,
        id: idNormalizado,
        statusEnvio: item.statusEnvio ?? existente.statusEnvio,
        eventoAssinado: item.eventoAssinado ?? existente.eventoAssinado,
      });
    }
  }
  return Array.from(porId.values()).sort((a, b) => {
    if (b.created_at !== a.created_at) return b.created_at - a.created_at;
    return a.id.localeCompare(b.id);
  });
}

function clonarMapaApagados(
  origem: Map<string, Set<string>>,
): Map<string, Set<string>> {
  const novo = new Map<string, Set<string>>();
  for (const [autor, ids] of origem.entries()) {
    novo.set(autor, new Set(ids));
  }
  return novo;
}

function foiApagadoPeloProprioAutor(
  apagadosPorAutor: Map<string, Set<string>>,
  pubkeyAutor: string,
  idPublicacao: string,
): boolean {
  return (
    apagadosPorAutor
      .get(pubkeyAutor.toLowerCase())
      ?.has(idPublicacao.toLowerCase()) ?? false
  );
}

interface EstadoFeed {
  membros: string[];
  perfis: Record<string, string>;
  publicacoes: PublicacaoFeed[];
  apagadosPorAutor: Map<string, Set<string>>;
  cursorUntil: number | null;
  tamanhoPagina: number;
  carregandoInicial: boolean;
  carregandoMais: boolean;
  temMais: boolean;
  erro: string | null;
  semConexao: boolean;
  obterNomeAutor: (pubkey: string) => string;
  atualizarMembros: (novosMembros: string[]) => void;
  carregarPerfis: (pubkeys: string[]) => Promise<void>;
  carregarInicial: () => Promise<void>;
  carregarPublicacaoPorId: (idPublicacao: string) => Promise<PublicacaoFeed | null>;
  carregarMais: () => Promise<number>;
  publicarOtimista: (
    texto: string,
    tagsExtras?: string[][],
  ) => Promise<PublicacaoFeed>;
  tentarNovamentePublicacao: (idPublicacao: string) => Promise<boolean>;
  apagarPublicacao: (idPublicacao: string) => Promise<boolean>;
  iniciarAssinatura: () => () => void;
  definirTamanhoPaginaParaTeste: (tamanho: number) => void;
  resetarParaTeste: () => void;
}

export const useFeedStore = create<EstadoFeed>((set, get) => ({
  membros: [],
  perfis: {},
  publicacoes: [],
  apagadosPorAutor: new Map<string, Set<string>>(),
  cursorUntil: null,
  tamanhoPagina: TAMANHO_PAGINA_FEED,
  carregandoInicial: false,
  carregandoMais: false,
  temMais: false,
  erro: null,
  semConexao: false,

  obterNomeAutor: (pubkey: string) => {
    const pk = pubkey.trim().toLowerCase();
    const nome = get().perfis[pk]?.trim();
    return nome ? nome : NOME_CARREGANDO_PERFIL;
  },

  atualizarMembros: (novosMembros: string[]) => {
    const normalizados = Array.from(
      new Set(
        novosMembros
          .map((m) => m.trim().toLowerCase())
          .filter((m) => /^[0-9a-f]{64}$/.test(m)),
      ),
    );
    const atuais = get().membros;
    const mesmaLista =
      atuais.length === normalizados.length &&
      atuais.every((m, idx) => m === normalizados[idx]);
    if (mesmaLista) return;

    const conjunto = new Set(normalizados);
    const novosSemPerfil = normalizados.filter((m) => !get().perfis[m]);
    set((estado) => ({
      membros: normalizados,
      publicacoes: estado.publicacoes.filter((p) =>
        conjunto.has(p.pubkey.toLowerCase()),
      ),
    }));
    if (novosSemPerfil.length > 0) {
      void get().carregarPerfis(novosSemPerfil);
    }
  },

  carregarPerfis: async (pubkeys: string[]) => {
    if (pubkeys.length === 0) return;
    try {
      const novosPerfis = await buscarPerfisMembros(pubkeys);
      set((estado) => ({
        perfis: { ...estado.perfis, ...novosPerfis },
      }));
    } catch {
      // Enquanto o perfil não chega, a interface continua exibindo "…"
    }
  },

  carregarInicial: async () => {
    if (get().carregandoInicial) return;
    set({ carregandoInicial: true, erro: null, semConexao: false });

    try {
      const membros = await buscarMembrosGrupo(CONFIG.adminPubkey);
      if (membros.length === 0) {
        set({
          membros: [],
          publicacoes: [],
          cursorUntil: null,
          carregandoInicial: false,
          temMais: false,
        });
        return;
      }

      set({ membros });
      const tamanhoPagina = get().tamanhoPagina;

      // Dispara busca de perfis em paralelo para que os posts possam aparecer com "…"
      // imediatamente caso os perfis demorem mais que as publicações
      const promessaPerfis = get().carregarPerfis(membros);

      const apagadosRemotos = await buscarIdsApagadosPorAutor(membros);
      const apagadosMesclados = clonarMapaApagados(get().apagadosPorAutor);
      for (const [autor, ids] of apagadosRemotos.entries()) {
        let conj = apagadosMesclados.get(autor);
        if (!conj) {
          conj = new Set<string>();
          apagadosMesclados.set(autor, conj);
        }
        for (const id of ids) conj.add(id);
      }

      for (const [autor, ids] of apagadosMesclados.entries()) {
        useInteracoesStore.getState().registrarApagados(autor, [...ids]);
      }

      const resultado = await buscarPaginaFeedPaginada(membros, {
        limit: tamanhoPagina,
        apagadosPorAutor: apagadosMesclados,
      });

      set((estado) => {
        // Preserva publicações otimistas locais que ainda não estejam apagadas
        const otimistasLocais = estado.publicacoes.filter(
          (p) =>
            (p.statusEnvio === "enviando" || p.statusEnvio === "erro") &&
            !foiApagadoPeloProprioAutor(apagadosMesclados, p.pubkey, p.id),
        );
        return {
          apagadosPorAutor: apagadosMesclados,
          publicacoes: ordenarEDeduplicarPublicacoes([
            ...otimistasLocais,
            ...resultado.publicacoes,
          ]),
          cursorUntil: resultado.cursorUntil,
          carregandoInicial: false,
          temMais: resultado.temMais,
        };
      });

      await promessaPerfis;
    } catch (erro) {
      set({
        carregandoInicial: false,
        semConexao: erro instanceof ErroSemConexao,
        erro:
          erro instanceof Error
            ? erro.message
            : "Não foi possível carregar as publicações do grupo.",
      });
    }
  },

  carregarPublicacaoPorId: async (idPublicacao: string) => {
    const idLimpo = idPublicacao.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(idLimpo)) return null;

    const existente = get().publicacoes.find((p) => p.id === idLimpo);
    if (existente) return existente;

    try {
      const membros =
        get().membros.length > 0
          ? get().membros
          : await buscarMembrosGrupo(CONFIG.adminPubkey);
      if (membros.length === 0) return null;
      if (get().membros.length === 0) set({ membros });

      const evt = await buscarEventoUnico({
        ids: [idLimpo],
        kinds: [KIND_PUBLICACAO],
      });
      if (!evt || !ehPublicacaoRaiz(evt)) return null;

      const pk = evt.pubkey.toLowerCase();
      if (!membros.includes(pk)) return null;

      const apagados = await buscarIdsApagadosPorAutor([pk]);
      if (foiApagadoPeloProprioAutor(apagados, pk, idLimpo)) return null;

      const post: PublicacaoFeed = {
        id: idLimpo,
        pubkey: pk,
        content: evt.content,
        created_at: evt.created_at,
        tags: evt.tags.map((t) => [...t]),
      };
      set((estado) => ({
        publicacoes: ordenarEDeduplicarPublicacoes([post, ...estado.publicacoes]),
      }));
      void get().carregarPerfis([pk]);
      return post;
    } catch (erro) {
      set({
        semConexao: erro instanceof ErroSemConexao,
        erro:
          erro instanceof Error
            ? erro.message
            : "Não foi possível carregar a publicação.",
      });
      return null;
    }
  },

  carregarMais: async () => {
    const {
      carregandoInicial,
      carregandoMais,
      temMais,
      publicacoes,
      membros,
      tamanhoPagina,
      cursorUntil,
      apagadosPorAutor,
    } = get();

    if (
      carregandoInicial ||
      carregandoMais ||
      !temMais ||
      publicacoes.length === 0 ||
      membros.length === 0
    ) {
      return 0;
    }

    set({ carregandoMais: true, erro: null, semConexao: false });

    try {
      const maisAntiga = publicacoes[publicacoes.length - 1];
      const untilEfetivo =
        cursorUntil !== null
          ? Math.min(cursorUntil, maisAntiga.created_at)
          : maisAntiga.created_at;
      const idsExistentes = new Set(
        publicacoes.map((p) => p.id.toLowerCase()),
      );

      const resultado = await buscarPaginaFeedPaginada(membros, {
        limit: tamanhoPagina,
        until: untilEfetivo,
        idsJaCarregados: idsExistentes,
        apagadosPorAutor,
      });

      set((estado) => ({
        publicacoes: ordenarEDeduplicarPublicacoes([
          ...estado.publicacoes,
          ...resultado.publicacoes,
        ]),
        cursorUntil: resultado.cursorUntil,
        carregandoMais: false,
        temMais: resultado.temMais,
      }));

      return resultado.publicacoes.length;
    } catch (erro) {
      set({
        carregandoMais: false,
        semConexao: erro instanceof ErroSemConexao,
        erro:
          erro instanceof Error
            ? erro.message
            : "Não foi possível carregar publicações mais antigas.",
      });
      return 0;
    }
  },

  publicarOtimista: async (texto: string, tagsExtras: string[][] = []) => {
    const input = criarInputEventoPublicacao(texto, tagsExtras);
    const eventoAssinado = await assinarEvento(input);
    const pubkeyAutor = eventoAssinado.pubkey.toLowerCase();
    const idPost = eventoAssinado.id.toLowerCase();

    const nomeContaLocal = useContaStore.getState().nome.trim();
    const itemOtimista: PublicacaoFeed = {
      id: idPost,
      pubkey: pubkeyAutor,
      content: eventoAssinado.content,
      created_at: eventoAssinado.created_at,
      tags: eventoAssinado.tags.map((t) => [...t]),
      statusEnvio: "enviando",
      eventoAssinado,
    };

    // Insere imediatamente no feed (otimista) e navega para o feed
    set((estado) => ({
      perfis:
        nomeContaLocal && !estado.perfis[pubkeyAutor]
          ? { ...estado.perfis, [pubkeyAutor]: nomeContaLocal }
          : estado.perfis,
      publicacoes: ordenarEDeduplicarPublicacoes([
        itemOtimista,
        ...estado.publicacoes,
      ]),
    }));

    useNavegacaoStore.getState().substituirPara("feed");

    try {
      await publicarEventoAssinado(eventoAssinado);
      set((estado) => ({
        publicacoes: estado.publicacoes.map((p) =>
          p.id === idPost ? { ...p, statusEnvio: "enviado" } : p,
        ),
      }));
      return { ...itemOtimista, statusEnvio: "enviado" };
    } catch {
      set((estado) => ({
        publicacoes: estado.publicacoes.map((p) =>
          p.id === idPost ? { ...p, statusEnvio: "erro" } : p,
        ),
      }));
      return { ...itemOtimista, statusEnvio: "erro" };
    }
  },

  tentarNovamentePublicacao: async (idPublicacao: string) => {
    const idLimpo = idPublicacao.trim().toLowerCase();
    const alvo = get().publicacoes.find((p) => p.id === idLimpo);
    if (!alvo || !alvo.eventoAssinado) return false;

    set((estado) => ({
      publicacoes: estado.publicacoes.map((p) =>
        p.id === idLimpo ? { ...p, statusEnvio: "enviando" } : p,
      ),
    }));

    try {
      await publicarEventoAssinado(alvo.eventoAssinado);
      set((estado) => ({
        publicacoes: estado.publicacoes.map((p) =>
          p.id === idLimpo ? { ...p, statusEnvio: "enviado" } : p,
        ),
      }));
      return true;
    } catch {
      set((estado) => ({
        publicacoes: estado.publicacoes.map((p) =>
          p.id === idLimpo ? { ...p, statusEnvio: "erro" } : p,
        ),
      }));
      return false;
    }
  },

  apagarPublicacao: async (idPublicacao: string) => {
    const idLimpo = idPublicacao.trim().toLowerCase();
    const pubkeyLocal = (
      useContaStore.getState().pubkey ?? (await obterPubkey())
    )
      ?.trim()
      .toLowerCase();
    if (!pubkeyLocal) return false;

    const alvo = get().publicacoes.find((p) => p.id === idLimpo);
    if (alvo && alvo.pubkey.toLowerCase() !== pubkeyLocal) {
      throw new Error("Você só pode apagar suas próprias publicações.");
    }

    // Remove o item na hora da interface (§4.5)
    set((estado) => {
      const novoMapa = clonarMapaApagados(estado.apagadosPorAutor);
      let conj = novoMapa.get(pubkeyLocal);
      if (!conj) {
        conj = new Set<string>();
        novoMapa.set(pubkeyLocal, conj);
      }
      conj.add(idLimpo);
      return {
        apagadosPorAutor: novoMapa,
        publicacoes: estado.publicacoes.filter((p) => p.id !== idLimpo),
      };
    });

    try {
      await apagarEvento(idLimpo);
      set({ erro: null, semConexao: false });
      return true;
    } catch (erro) {
      // Se não chegou ao relay, restaura o post no feed e avisa o usuário
      set((estado) => {
        const novoMapa = clonarMapaApagados(estado.apagadosPorAutor);
        novoMapa.get(pubkeyLocal)?.delete(idLimpo);
        return {
          apagadosPorAutor: novoMapa,
          publicacoes: alvo
            ? ordenarEDeduplicarPublicacoes([alvo, ...estado.publicacoes])
            : estado.publicacoes,
          semConexao: erro instanceof ErroSemConexao,
          erro: "Não foi possível apagar a publicação. Verifique sua conexão e tente de novo.",
        };
      });
      return false;
    }
  },

  iniciarAssinatura: () => {
    const membros = get().membros;
    if (membros.length === 0) {
      return () => {};
    }

    const conjuntoMembros = new Set(membros.map((m) => m.toLowerCase()));
    const agora = Math.floor(Date.now() / 1000);

    const subFeed = assinarRelay(criarFiltroFeed(membros, { since: agora }), {
      aoReceberEvento: (evt) => {
        const pk = evt.pubkey.toLowerCase();
        if (evt.kind !== KIND_PUBLICACAO || !conjuntoMembros.has(pk)) return;
        if (!ehPublicacaoRaiz(evt)) return;

        const idPost = evt.id.toLowerCase();
        if (foiApagadoPeloProprioAutor(get().apagadosPorAutor, pk, idPost)) {
          return;
        }

        const novaPublicacao: PublicacaoFeed = {
          id: idPost,
          pubkey: pk,
          content: evt.content,
          created_at: evt.created_at,
          tags: evt.tags.map((t) => [...t]),
          statusEnvio: "enviado",
        };

        set((estado) => ({
          publicacoes: ordenarEDeduplicarPublicacoes([
            novaPublicacao,
            ...estado.publicacoes,
          ]),
        }));
      },
    });

    const subApagados = assinarRelay(
      criarFiltroApagados(membros, { since: agora }),
      {
        aoReceberEvento: (evt) => {
          const pk = evt.pubkey.toLowerCase();
          if (evt.kind !== KIND_APAGAR || !conjuntoMembros.has(pk)) return;
          const idsAlvo = extrairIdsApagadosDeEvento(evt);
          if (idsAlvo.length === 0) return;

          useInteracoesStore.getState().registrarApagados(pk, idsAlvo);
          set((estado) => {
            const novoMapa = clonarMapaApagados(estado.apagadosPorAutor);
            let conj = novoMapa.get(pk);
            if (!conj) {
              conj = new Set<string>();
              novoMapa.set(pk, conj);
            }
            for (const id of idsAlvo) {
              conj.add(id);
            }
            // Só remove publicações cujo próprio autor emitiu o kind 5 (§4.5)
            const filtradas = estado.publicacoes.filter(
              (p) => !(p.pubkey === pk && conj!.has(p.id)),
            );
            return {
              apagadosPorAutor: novoMapa,
              publicacoes: filtradas,
            };
          });
        },
      },
    );

    const subPerfis = assinarRelay(criarFiltroPerfis(membros), {
      aoReceberEvento: (evt) => {
        const pk = evt.pubkey.toLowerCase();
        if (evt.kind !== KIND_PERFIL || !conjuntoMembros.has(pk)) return;
        const nome = extrairNomeDeEventoPerfil(evt);
        if (!nome) return;
        set((estado) => ({
          perfis: { ...estado.perfis, [pk]: nome },
        }));
      },
    });

    const subMembros = assinarMembrosGrupo((novosMembros) => {
      get().atualizarMembros(novosMembros);
    }, CONFIG.adminPubkey);

    return () => {
      subFeed.close();
      subApagados.close();
      subPerfis.close();
      subMembros.close();
    };
  },

  definirTamanhoPaginaParaTeste: (tamanho: number) => {
    set({ tamanhoPagina: Math.max(1, tamanho) });
  },

  resetarParaTeste: () => {
    set({
      membros: [],
      perfis: {},
      publicacoes: [],
      apagadosPorAutor: new Map<string, Set<string>>(),
      cursorUntil: null,
      tamanhoPagina: TAMANHO_PAGINA_FEED,
      carregandoInicial: false,
      carregandoMais: false,
      temMais: false,
      erro: null,
      semConexao: false,
    });
  },
}));
