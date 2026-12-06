import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  finalizeEvent,
  generateSecretKey,
  getPublicKey,
  type Event,
} from "nostr-tools/pure";
import * as nostrPublicApi from "./index";
import { definirModoEstritoNavegadorParaTeste } from "./chaves";
import {
  CLIENT_TAG,
  KIND_APAGAR,
  KIND_GRUPO_MEMBROS,
  KIND_PEDIDO_ENTRADA,
  KIND_PERFIL,
  KIND_PUBLICACAO,
  KIND_REACAO,
  TAG_D_MEMBROS,
  TAG_D_PEDIDO,
  type PoolLike,
  assinarEvento,
  assinarRelay,
  buscarEventoUnico,
  buscarEventos,
  buscarNomePerfil,
  configurarPool,
  criarConta,
  criarFiltroFeed,
  criarFiltroInteracoes,
  criarFiltroMembros,
  criarFiltroPedidos,
  criarFiltroPerfis,
  exportarContaCriptografada,
  garantirTagCliente,
  limparConta,
  obterPubkey,
  possuiConta,
  publicar,
  publicarMembrosGrupo,
  publicarPedidoEntrada,
  publicarPerfil,
  restaurarContaCriptografada,
  validarEvento,
  verificarMembroAprovado,
} from "./index";
import { extrairIniciais } from "../componentes/AvatarIniciais";
import {
  configurarAdminPubkeyParaTeste,
  configurarCodigoConviteParaTeste,
} from "../config";
import {
  ehContaAdmin,
  extrairConviteDaHash,
  useContaStore,
} from "../stores/conta";
import { NOME_CARREGANDO_PERFIL, useFeedStore } from "../stores/feed";
import { useNavegacaoStore } from "../stores/navegacao";
import { montarLinkConvite, usePedidosStore } from "../stores/pedidos";

describe("src/nostr — T2 a T6 (chaves, eventos, filtros, pool, boas-vindas, pedidos, feed e compositor)", () => {
  beforeEach(async () => {
    definirModoEstritoNavegadorParaTeste(false);
    configurarAdminPubkeyParaTeste("");
    configurarCodigoConviteParaTeste("grupo");
    await limparConta();
    useContaStore.getState().resetarParaTeste();
    usePedidosStore.getState().resetarParaTeste();
    useFeedStore.getState().resetarParaTeste();
    useNavegacaoStore.setState({ telaAtual: "boas-vindas" });
    configurarPool({
      pool: null,
      relayUrl: "wss://relay.teste.local/",
    });
  });

  it("gera chave em silêncio, grava localmente e expõe apenas a pubkey (hex de 64 caracteres)", async () => {
    expect(await possuiConta()).toBe(false);
    expect(await obterPubkey()).toBeNull();

    const pubkey = await criarConta();
    expect(pubkey).toMatch(/^[0-9a-f]{64}$/);
    expect(await possuiConta()).toBe(true);
    expect(await obterPubkey()).toBe(pubkey);

    const nomesExportados = Object.keys(nostrPublicApi);
    expect(nomesExportados).not.toContain("assinarComChaveLocalInterna");
    expect(nomesExportados).not.toContain("lerChavePrivadaInterna");
  });

  it("(1) criarConta não sobrescreve conta existente e devolve a mesma pubkey mesmo em chamadas concorrentes", async () => {
    const [primeira, concorrente] = await Promise.all([
      criarConta(),
      criarConta(),
    ]);
    expect(concorrente).toBe(primeira);

    const repetida = await criarConta();
    expect(repetida).toBe(primeira);
    expect(await obterPubkey()).toBe(primeira);
  });

  it("(2) restaurarContaCriptografada não substitui conta existente sem confirmação explícita", async () => {
    const pubkeyContaA = await criarConta();
    const ncryptsecContaA = await exportarContaCriptografada("senha-a");

    await limparConta();
    const pubkeyContaB = await criarConta();
    expect(pubkeyContaB).not.toBe(pubkeyContaA);

    await expect(
      restaurarContaCriptografada(ncryptsecContaA, "senha-a"),
    ).rejects.toThrow(/Já existe uma conta salva neste aparelho/i);
    expect(await obterPubkey()).toBe(pubkeyContaB);

    await expect(
      restaurarContaCriptografada(ncryptsecContaA, "senha-a", {
        substituirExistente: false,
      }),
    ).rejects.toThrow(/Já existe uma conta salva neste aparelho/i);
    expect(await obterPubkey()).toBe(pubkeyContaB);

    const restaurada = await restaurarContaCriptografada(
      ncryptsecContaA,
      "senha-a",
      { substituirExistente: true },
    );
    expect(restaurada).toBe(pubkeyContaA);
    expect(await obterPubkey()).toBe(pubkeyContaA);
  });

  it("(3) no navegador sem IndexedDB (modo estrito), lança erro claro e não usa memória volátil", async () => {
    definirModoEstritoNavegadorParaTeste(true);

    await expect(criarConta()).rejects.toThrow(/armazenamento local/i);
    await expect(obterPubkey()).rejects.toThrow(/armazenamento local/i);
  });

  it("(4) chama navigator.storage.persist() após criar ou restaurar conta quando disponível", async () => {
    const persistMock = vi.fn().mockResolvedValue(true);
    vi.stubGlobal("navigator", {
      storage: { persist: persistMock },
    });

    try {
      await criarConta();
      expect(persistMock).toHaveBeenCalledTimes(1);

      const backup = await exportarContaCriptografada("senha-123");
      await limparConta();

      await restaurarContaCriptografada(backup, "senha-123");
      expect(persistMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("assina evento com a chave local, adiciona tag client e verifica assinatura com verifyEvent", async () => {
    const pubkey = await criarConta();

    const evento = await assinarEvento({
      kind: KIND_PUBLICACAO,
      content: "Olá, grupo!",
      tags: [["r", "https://youtube.com/watch?v=dQw4w9WgXcQ"]],
    });

    expect(evento.pubkey).toBe(pubkey);
    expect(evento.content).toBe("Olá, grupo!");
    expect(evento.tags).toContainEqual(CLIENT_TAG);
    expect(validarEvento(evento)).toBe(true);
  });

  it("não duplica a tag client quando ela já está presente", () => {
    const tags = garantirTagCliente([
      ["client", "cliente-nostr"],
      ["p", "abc"],
    ]);
    const ocorrencias = tags.filter(
      (t) => t[0] === "client" && t[1] === "cliente-nostr",
    );
    expect(ocorrencias).toHaveLength(1);
  });

  it("rejeita evento adulterado mesmo após ter sido assinado e marcado como verificado pelo nostr-tools", async () => {
    await criarConta();
    const eventoValido = await assinarEvento({
      kind: KIND_PUBLICACAO,
      content: "Texto original íntegro",
    });

    expect(validarEvento(eventoValido)).toBe(true);

    const adulteradoConteudo: Event = {
      ...eventoValido,
      content: "Texto adulterado por atacante",
    };
    expect(validarEvento(adulteradoConteudo)).toBe(false);

    const sigInvalida =
      (eventoValido.sig[0] === "a" ? "b" : "a") + eventoValido.sig.slice(1);
    const adulteradoSig: Event = {
      ...eventoValido,
      sig: sigInvalida,
    };
    expect(validarEvento(adulteradoSig)).toBe(false);

    expect(validarEvento(null)).toBe(false);
    expect(validarEvento({})).toBe(false);
    expect(validarEvento({ ...eventoValido, tags: ["invalido"] })).toBe(false);
  });

  it("publica no relay único e filtra eventos inválidos recebidos no pool antes de saírem do módulo", async () => {
    const pubkey = await criarConta();
    const publicados: { relays: string[]; event: Event }[] = [];
    let callbackEventoSub: ((evt: Event) => void) | undefined;

    const eventoValido = await assinarEvento({
      kind: KIND_PUBLICACAO,
      content: "Mensagem válida do relay",
    });
    const eventoFalso: Event = {
      ...eventoValido,
      content: "Mensagem com assinatura inválida",
    };

    const mockPool: PoolLike = {
      publish: (relays, event) => {
        publicados.push({ relays, event });
        return [Promise.resolve("ok")];
      },
      subscribeMany: (_relays, _filter, params) => {
        callbackEventoSub = params.onevent;
        params.oneose?.();
        return { close: vi.fn() };
      },
      querySync: async () => [eventoValido, eventoFalso],
      get: async () => eventoFalso,
      close: vi.fn(),
    };

    configurarPool({
      pool: mockPool,
      relayUrl: "wss://relay.exemplo.com/",
    });

    const publicado = await publicar({
      kind: KIND_PUBLICACAO,
      content: "Post enviado pelo publicar()",
    });
    expect(publicado.pubkey).toBe(pubkey);
    expect(publicados).toHaveLength(1);
    expect(publicados[0].relays).toEqual(["wss://relay.exemplo.com/"]);
    expect(validarEvento(publicados[0].event)).toBe(true);

    const recebidosNaSub: Event[] = [];
    let fimDoHistoricoChamado = false;
    assinarRelay(criarFiltroFeed([pubkey]), {
      aoReceberEvento: (evt) => recebidosNaSub.push(evt),
      aoFimDoHistorico: () => {
        fimDoHistoricoChamado = true;
      },
    });

    expect(fimDoHistoricoChamado).toBe(true);
    callbackEventoSub?.(eventoFalso);
    callbackEventoSub?.(eventoValido);
    expect(recebidosNaSub).toHaveLength(1);
    expect(recebidosNaSub[0].id).toBe(eventoValido.id);

    const lista = await buscarEventos(criarFiltroFeed([pubkey]));
    expect(lista).toHaveLength(1);
    expect(lista[0].id).toBe(eventoValido.id);

    const unicoInvalido = await buscarEventoUnico(criarFiltroPerfis([pubkey]));
    expect(unicoInvalido).toBeNull();
  });

  it("exporta e restaura conta com senha via NIP-49 (ncryptsec) preservando a pubkey", async () => {
    const pubkeyOriginal = await criarConta();
    const ncryptsec = await exportarContaCriptografada("senha-forte-123");
    expect(ncryptsec.startsWith("ncryptsec1")).toBe(true);

    await limparConta();
    expect(await obterPubkey()).toBeNull();

    const pubkeyRestaurada = await restaurarContaCriptografada(
      ncryptsec,
      "senha-forte-123",
    );
    expect(pubkeyRestaurada).toBe(pubkeyOriginal);
    expect(await obterPubkey()).toBe(pubkeyOriginal);
  });

  it("constrói filtros para membros, pedidos, perfis, feed e interações", () => {
    const admin = "a".repeat(64);
    const membro = "b".repeat(64);
    const idPost = "c".repeat(64);

    expect(criarFiltroMembros(admin)).toEqual({
      kinds: [KIND_GRUPO_MEMBROS],
      authors: [admin],
      "#d": ["membros"],
      limit: 1,
    });

    expect(criarFiltroPedidos({ limit: 50 })).toEqual({
      kinds: [KIND_PEDIDO_ENTRADA],
      "#d": ["cliente-nostr/pedido"],
      limit: 50,
    });

    expect(criarFiltroPerfis([membro])).toEqual({
      kinds: [KIND_PERFIL],
      authors: [membro],
    });

    expect(criarFiltroFeed([membro], { limit: 20, until: 1700000000 })).toEqual(
      {
        kinds: [KIND_PUBLICACAO],
        authors: [membro],
        limit: 20,
        until: 1700000000,
      },
    );

    expect(criarFiltroInteracoes(idPost, [membro])).toEqual({
      kinds: [KIND_PUBLICACAO, KIND_APAGAR, KIND_REACAO],
      "#e": [idPost],
      authors: [membro],
    });
  });

  it("T3: publica perfil (kind 0), pedido de entrada (kind 30078) e verifica aprovação na lista do admin", async () => {
    const skAdmin = generateSecretKey();
    const publicados: Event[] = [];
    const eventoPerfilAdmin = finalizeEvent(
      {
        kind: KIND_PERFIL,
        created_at: Math.floor(Date.now() / 1000),
        tags: [],
        content: JSON.stringify({ name: "Fernando" }),
      },
      skAdmin,
    );

    const mockPool: PoolLike = {
      publish: (_relays, event) => {
        publicados.push(event);
        return [Promise.resolve("ok")];
      },
      subscribeMany: () => ({ close: vi.fn() }),
      querySync: async (_relays, filter) => {
        if (filter.kinds?.includes(KIND_PERFIL)) {
          return [eventoPerfilAdmin];
        }
        if (filter.kinds?.includes(KIND_GRUPO_MEMBROS)) {
          const pubkeyUsuario = await obterPubkey();
          return [
            finalizeEvent(
              {
                kind: KIND_GRUPO_MEMBROS,
                created_at: Math.floor(Date.now() / 1000),
                tags: [
                  ["d", TAG_D_MEMBROS],
                  ...(pubkeyUsuario ? [["p", pubkeyUsuario]] : []),
                ],
                content: "",
              },
              skAdmin,
            ),
          ];
        }
        return [];
      },
      get: async () => null,
      close: vi.fn(),
    };

    configurarPool({
      pool: mockPool,
      relayUrl: "wss://relay.exemplo.com/",
    });

    expect(extrairConviteDaHash("#convite=familia-2026")).toBe("familia-2026");
    expect(extrairConviteDaHash("#")).toBeNull();

    useContaStore.setState({ convite: "familia-2026", nome: "Maria" });

    const promessaEntrar = useContaStore.getState().entrar();
    expect(useContaStore.getState().processandoEntrada).toBe(true);
    expect(await useContaStore.getState().entrar()).toBe(false);

    const sucesso = await promessaEntrar;
    expect(sucesso).toBe(true);
    expect(useContaStore.getState().processandoEntrada).toBe(false);
    expect(useNavegacaoStore.getState().telaAtual).toBe("espera");

    expect(publicados).toHaveLength(2);
    const evtPerfil = publicados.find((e) => e.kind === KIND_PERFIL);
    const evtPedido = publicados.find((e) => e.kind === KIND_PEDIDO_ENTRADA);

    expect(evtPerfil).toBeDefined();
    expect(JSON.parse(evtPerfil!.content)).toEqual({ name: "Maria" });
    expect(evtPerfil!.tags).toContainEqual(CLIENT_TAG);

    expect(evtPedido).toBeDefined();
    expect(JSON.parse(evtPedido!.content)).toEqual({
      nome: "Maria",
      convite: "familia-2026",
    });
    expect(evtPedido!.tags).toContainEqual(["d", TAG_D_PEDIDO]);
    expect(evtPedido!.tags).toContainEqual(CLIENT_TAG);

    const adminPubkey = eventoPerfilAdmin.pubkey;
    expect(await buscarNomePerfil(adminPubkey)).toBe("Fernando");

    const pubkeyMaria = (await obterPubkey())!;
    expect(await verificarMembroAprovado(pubkeyMaria, adminPubkey)).toBe(true);

    await expect(publicarPerfil("   ")).rejects.toThrow();
    await expect(publicarPedidoEntrada("", "abc")).rejects.toThrow();
  });

  it("T4: lista pedidos, impede auto-aprovação por não-admin, aprova membro (kind 30000) e tira membro da espera", async () => {
    const skJoao = generateSecretKey();
    const pkJoao = getPublicKey(skJoao);
    const skAna = generateSecretKey();
    const pkAna = getPublicKey(skAna);
    const skAtacante = generateSecretKey();
    const pkAtacante = getPublicKey(skAtacante);

    const pedidoJoao = finalizeEvent(
      {
        kind: KIND_PEDIDO_ENTRADA,
        created_at: 1700000100,
        tags: [["d", TAG_D_PEDIDO], CLIENT_TAG],
        content: JSON.stringify({ nome: "João", convite: "grupo" }),
      },
      skJoao,
    );

    const pedidoAna = finalizeEvent(
      {
        kind: KIND_PEDIDO_ENTRADA,
        created_at: 1700000200,
        tags: [["d", TAG_D_PEDIDO], CLIENT_TAG],
        content: JSON.stringify({ nome: "Ana", convite: "grupo" }),
      },
      skAna,
    );

    const listaForjadaPeloAtacante = finalizeEvent(
      {
        kind: KIND_GRUPO_MEMBROS,
        created_at: 1700000999,
        tags: [
          ["d", TAG_D_MEMBROS],
          ["p", pkAtacante],
          ["p", pkJoao],
        ],
        content: "",
      },
      skAtacante,
    );

    const eventosRelay: Event[] = [
      pedidoJoao,
      pedidoAna,
      listaForjadaPeloAtacante,
    ];

    const mockPool: PoolLike = {
      publish: (_relays, event) => {
        eventosRelay.push(event);
        return [Promise.resolve("ok")];
      },
      subscribeMany: () => ({ close: vi.fn() }),
      querySync: async (_relays, filter) => {
        return eventosRelay.filter((e) => {
          if (filter.kinds && !filter.kinds.includes(e.kind)) return false;
          return true;
        });
      },
      get: async () => null,
      close: vi.fn(),
    };

    configurarPool({
      pool: mockPool,
      relayUrl: "wss://relay.exemplo.com/",
    });

    const pkAdmin = await criarConta();
    configurarAdminPubkeyParaTeste(pkAdmin);

    expect(ehContaAdmin(pkAdmin)).toBe(true);
    expect(ehContaAdmin(pkJoao)).toBe(false);
    expect(montarLinkConvite("https://grupo.exemplo.com")).toBe(
      "https://grupo.exemplo.com/#convite=grupo",
    );

    expect(await verificarMembroAprovado(pkJoao, pkAdmin)).toBe(false);
    expect(await verificarMembroAprovado(pkAtacante, pkAdmin)).toBe(false);

    await usePedidosStore.getState().carregar();
    const pendentesIniciais = usePedidosStore
      .getState()
      .obterPedidosPendentes();
    expect(pendentesIniciais.map((p) => p.nome)).toEqual(["Ana", "João"]);

    usePedidosStore.getState().ignorar(pkAna);
    expect(
      usePedidosStore
        .getState()
        .obterPedidosPendentes()
        .map((p) => p.nome),
    ).toEqual(["João"]);

    const aprovou = await usePedidosStore.getState().aprovar(pkJoao);
    expect(aprovou).toBe(true);
    expect(usePedidosStore.getState().obterPedidosPendentes()).toEqual([]);

    const eventoMembrosAdmin = eventosRelay.find(
      (e) => e.kind === KIND_GRUPO_MEMBROS && e.pubkey === pkAdmin,
    );
    expect(eventoMembrosAdmin).toBeDefined();
    expect(eventoMembrosAdmin!.tags).toContainEqual(["d", TAG_D_MEMBROS]);
    expect(eventoMembrosAdmin!.tags).toContainEqual(["p", pkAdmin]);
    expect(eventoMembrosAdmin!.tags).toContainEqual(["p", pkJoao]);

    useNavegacaoStore.setState({ telaAtual: "espera" });
    useContaStore.setState({ pubkey: pkJoao, aprovado: false });

    const joaoAprovado = await useContaStore.getState().checarAprovacao();
    expect(joaoAprovado).toBe(true);
    expect(useContaStore.getState().aprovado).toBe(true);
    expect(useNavegacaoStore.getState().telaAtual).toBe("feed");

    configurarAdminPubkeyParaTeste(pkAna);
    await expect(publicarMembrosGrupo([pkJoao], pkAna)).rejects.toThrow(
      /Apenas o administrador/i,
    );
  });

  it("T5: carrega feed filtrado por membros (descartando não-membros e comentários), mostra '…' enquanto kind 0 não chega e pagina por rolagem", async () => {
    const skAdmin = generateSecretKey();
    const pkAdmin = getPublicKey(skAdmin);
    const skMembro = generateSecretKey();
    const pkMembro = getPublicKey(skMembro);
    const skIntruso = generateSecretKey();
    const pkIntruso = getPublicKey(skIntruso);

    configurarAdminPubkeyParaTeste(pkAdmin);

    const eventoMembros = finalizeEvent(
      {
        kind: KIND_GRUPO_MEMBROS,
        created_at: 1700000000,
        tags: [
          ["d", TAG_D_MEMBROS],
          ["p", pkAdmin],
          ["p", pkMembro],
        ],
        content: "",
      },
      skAdmin,
    );

    const perfilMaria = finalizeEvent(
      {
        kind: KIND_PERFIL,
        created_at: 1700000010,
        tags: [],
        content: JSON.stringify({ name: "Maria Silva" }),
      },
      skMembro,
    );

    const post1 = finalizeEvent(
      {
        kind: KIND_PUBLICACAO,
        created_at: 1700000100,
        tags: [CLIENT_TAG],
        content: "Primeiro post do grupo",
      },
      skAdmin,
    );
    const post2 = finalizeEvent(
      {
        kind: KIND_PUBLICACAO,
        created_at: 1700000200,
        tags: [CLIENT_TAG],
        content: "Segundo post do grupo",
      },
      skMembro,
    );
    const post3 = finalizeEvent(
      {
        kind: KIND_PUBLICACAO,
        created_at: 1700000300,
        tags: [CLIENT_TAG],
        content: "Terceiro post do grupo",
      },
      skMembro,
    );

    const postIntruso = finalizeEvent(
      {
        kind: KIND_PUBLICACAO,
        created_at: 1700000400,
        tags: [CLIENT_TAG],
        content: "Spam de quem não é membro",
      },
      skIntruso,
    );

    const comentarioEmPost = finalizeEvent(
      {
        kind: KIND_PUBLICACAO,
        created_at: 1700000350,
        tags: [
          ["e", post3.id, "", "root"],
          ["p", pkMembro],
          CLIENT_TAG,
        ],
        content: "Isto é um comentário, não publicação raiz",
      },
      skAdmin,
    );

    let resolverPerfis!: (evts: Event[]) => void;
    const promessaPerfis = new Promise<Event[]>((resolve) => {
      resolverPerfis = resolve;
    });

    const todosPostsRelay = [
      post1,
      post2,
      post3,
      postIntruso,
      comentarioEmPost,
    ];

    const mockPool: PoolLike = {
      publish: () => [Promise.resolve("ok")],
      subscribeMany: () => ({ close: vi.fn() }),
      querySync: async (_relays, filter) => {
        if (filter.kinds?.includes(KIND_GRUPO_MEMBROS)) {
          return [eventoMembros];
        }
        if (filter.kinds?.includes(KIND_PERFIL)) {
          return promessaPerfis;
        }
        if (filter.kinds?.includes(KIND_PUBLICACAO)) {
          const candidatos = todosPostsRelay
            .filter((e) =>
              filter.until !== undefined ? e.created_at <= filter.until : true,
            )
            .sort((a, b) => b.created_at - a.created_at);
          return filter.limit ? candidatos.slice(0, filter.limit) : candidatos;
        }
        return [];
      },
      get: async () => null,
      close: vi.fn(),
    };

    configurarPool({
      pool: mockPool,
      relayUrl: "wss://relay.exemplo.com/",
    });

    useFeedStore.getState().definirTamanhoPaginaParaTeste(2);

    const promessaInicial = useFeedStore.getState().carregarInicial();

    await new Promise((r) => setTimeout(r, 20));

    expect(
      useFeedStore.getState().publicacoes.map((p) => p.content),
    ).toEqual(["Terceiro post do grupo", "Segundo post do grupo"]);
    expect(
      useFeedStore
        .getState()
        .publicacoes.some((p) => p.pubkey === pkIntruso),
    ).toBe(false);

    const nomeEnquantoCarrega = useFeedStore
      .getState()
      .obterNomeAutor(pkMembro);
    expect(nomeEnquantoCarrega).toBe(NOME_CARREGANDO_PERFIL);
    expect(nomeEnquantoCarrega).toBe("…");
    expect(nomeEnquantoCarrega).not.toContain(pkMembro);
    expect(extrairIniciais(nomeEnquantoCarrega)).toBe("…");

    resolverPerfis([perfilMaria]);
    await promessaInicial;

    expect(useFeedStore.getState().obterNomeAutor(pkMembro)).toBe(
      "Maria Silva",
    );
    expect(extrairIniciais("Maria Silva")).toBe("MS");
    expect(useFeedStore.getState().obterNomeAutor(pkAdmin)).toBe("…");
    expect(useFeedStore.getState().obterNomeAutor(pkAdmin)).not.toContain(
      pkAdmin,
    );

    expect(useFeedStore.getState().temMais).toBe(true);
    const carregados = await useFeedStore.getState().carregarMais();
    expect(carregados).toBe(1);
    expect(
      useFeedStore.getState().publicacoes.map((p) => p.content),
    ).toEqual([
      "Terceiro post do grupo",
      "Segundo post do grupo",
      "Primeiro post do grupo",
    ]);
    expect(useFeedStore.getState().temMais).toBe(false);
  });

  it("Paginação com muitos comentários: 100 comentários mais recentes que 30 posts raiz e todos os 30 posts carregam", async () => {
    const skAdmin = generateSecretKey();
    const pkAdmin = getPublicKey(skAdmin);
    configurarAdminPubkeyParaTeste(pkAdmin);

    const eventoMembros = finalizeEvent(
      {
        kind: KIND_GRUPO_MEMBROS,
        created_at: 1700000000,
        tags: [
          ["d", TAG_D_MEMBROS],
          ["p", pkAdmin],
        ],
        content: "",
      },
      skAdmin,
    );

    // 30 posts raiz com timestamps 1700000001..1700000030
    const postsRaiz: Event[] = [];
    for (let i = 1; i <= 30; i++) {
      postsRaiz.push(
        finalizeEvent(
          {
            kind: KIND_PUBLICACAO,
            created_at: 1700000000 + i,
            tags: [CLIENT_TAG],
            content: `Post raiz #${i}`,
          },
          skAdmin,
        ),
      );
    }

    // 100 comentários mais recentes (timestamps 1700001001..1700001100)
    const idAlvoComentario = postsRaiz[29].id;
    const comentariosRecentes: Event[] = [];
    for (let i = 1; i <= 100; i++) {
      comentariosRecentes.push(
        finalizeEvent(
          {
            kind: KIND_PUBLICACAO,
            created_at: 1700001000 + i,
            tags: [
              ["e", idAlvoComentario, "", "root"],
              ["p", pkAdmin],
              CLIENT_TAG,
            ],
            content: `Comentário recente #${i}`,
          },
          skAdmin,
        ),
      );
    }

    const todosEventosKind1 = [...comentariosRecentes, ...postsRaiz].sort(
      (a, b) => b.created_at - a.created_at,
    );

    const mockPool: PoolLike = {
      publish: () => [Promise.resolve("ok")],
      subscribeMany: () => ({ close: vi.fn() }),
      querySync: async (_relays, filter) => {
        if (filter.kinds?.includes(KIND_GRUPO_MEMBROS)) {
          return [eventoMembros];
        }
        if (filter.kinds?.includes(KIND_PUBLICACAO)) {
          const filtrados = todosEventosKind1.filter((e) =>
            filter.until !== undefined ? e.created_at <= filter.until : true,
          );
          return filter.limit ? filtrados.slice(0, filter.limit) : filtrados;
        }
        return [];
      },
      get: async () => null,
      close: vi.fn(),
    };

    configurarPool({
      pool: mockPool,
      relayUrl: "wss://relay.exemplo.com/",
    });

    // Página padrão de 20 itens: primeira página deve atravessar os 100 comentários e trazer 20 posts raiz
    await useFeedStore.getState().carregarInicial();
    expect(useFeedStore.getState().publicacoes).toHaveLength(20);
    expect(useFeedStore.getState().publicacoes[0].content).toBe(
      "Post raiz #30",
    );
    expect(useFeedStore.getState().publicacoes[19].content).toBe(
      "Post raiz #11",
    );
    expect(useFeedStore.getState().temMais).toBe(true);

    // Segunda página carrega os 10 posts raiz restantes (#10..#1)
    const adicionados = await useFeedStore.getState().carregarMais();
    expect(adicionados).toBe(10);
    expect(useFeedStore.getState().publicacoes).toHaveLength(30);
    expect(useFeedStore.getState().publicacoes[29].content).toBe(
      "Post raiz #1",
    );
    expect(useFeedStore.getState().temMais).toBe(false);
  });

  it("T6: publicação otimista, reenvio em caso de falha e exclusão (kind 5) apenas de eventos próprios", async () => {
    const pkAutor = await criarConta();
    const skOutroMembro = generateSecretKey();
    const pkOutroMembro = getPublicKey(skOutroMembro);

    configurarAdminPubkeyParaTeste(pkAutor);
    useContaStore.setState({ pubkey: pkAutor, nome: "Fernando" });

    let falharPublicacaoNoRelay = true;
    const publicadosNoRelay: Event[] = [];
    const callbacksApagados: Array<(evt: Event) => void> = [];

    const mockPool: PoolLike = {
      publish: (_relays, event) => {
        if (falharPublicacaoNoRelay && event.kind === KIND_PUBLICACAO) {
          return [Promise.reject(new Error("Falha simulada de rede"))];
        }
        publicadosNoRelay.push(event);
        return [Promise.resolve("ok")];
      },
      subscribeMany: (_relays, filter, params) => {
        if (filter.kinds?.includes(KIND_APAGAR) && params.onevent) {
          callbacksApagados.push(params.onevent);
        }
        params.oneose?.();
        return { close: vi.fn() };
      },
      querySync: async () => [],
      get: async () => null,
      close: vi.fn(),
    };

    configurarPool({
      pool: mockPool,
      relayUrl: "wss://relay.exemplo.com/",
    });

    useFeedStore.setState({ membros: [pkAutor, pkOutroMembro] });
    const fecharSub = useFeedStore.getState().iniciarAssinatura();

    // 1. Publicação otimista entra imediatamente no feed e navega para "feed", mas marca "erro" quando o relay falha
    useNavegacaoStore.setState({ telaAtual: "compositor" });
    const promessaPub = useFeedStore
      .getState()
      .publicarOtimista("Mensagem otimista de teste");

    const resultadoComErro = await promessaPub;
    expect(useNavegacaoStore.getState().telaAtual).toBe("feed");
    expect(resultadoComErro.statusEnvio).toBe("erro");
    expect(useFeedStore.getState().publicacoes).toHaveLength(1);
    expect(useFeedStore.getState().publicacoes[0].statusEnvio).toBe("erro");
    expect(useFeedStore.getState().publicacoes[0].content).toBe(
      "Mensagem otimista de teste",
    );

    // 2. Tocar para tentar de novo reenvia o evento assinado e marca como "enviado"
    falharPublicacaoNoRelay = false;
    const reenviado = await useFeedStore
      .getState()
      .tentarNovamentePublicacao(resultadoComErro.id);
    expect(reenviado).toBe(true);
    expect(useFeedStore.getState().publicacoes[0].statusEnvio).toBe("enviado");
    expect(
      publicadosNoRelay.some(
        (e) => e.id === resultadoComErro.id && e.kind === KIND_PUBLICACAO,
      ),
    ).toBe(true);

    // 3. Outro membro tentando apagar o post do autor via kind 5 é ignorado (§4.5)
    const kind5FalsoDeOutroMembro = finalizeEvent(
      {
        kind: KIND_APAGAR,
        created_at: Math.floor(Date.now() / 1000),
        tags: [["e", resultadoComErro.id], CLIENT_TAG],
        content: "",
      },
      skOutroMembro,
    );
    for (const cb of callbacksApagados) {
      cb(kind5FalsoDeOutroMembro);
    }
    expect(useFeedStore.getState().publicacoes).toHaveLength(1);

    // 4. Autor apaga a própria publicação: remove na hora e publica kind 5 no relay
    const apagou = await useFeedStore
      .getState()
      .apagarPublicacao(resultadoComErro.id);
    expect(apagou).toBe(true);
    expect(useFeedStore.getState().publicacoes).toHaveLength(0);

    const eventoKind5 = publicadosNoRelay.find((e) => e.kind === KIND_APAGAR);
    expect(eventoKind5).toBeDefined();
    expect(eventoKind5!.pubkey).toBe(pkAutor);
    expect(eventoKind5!.tags).toContainEqual(["e", resultadoComErro.id]);

    fecharSub();
  });
});
