import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type Event,
  type EventTemplate,
  finalizeEvent,
  generateSecretKey,
  getPublicKey,
} from "nostr-tools/pure";
import {
  configurarAdminPubkeyParaTeste,
  configurarCodigoConviteParaTeste,
} from "../config";
import { adminNaoConfigurado } from "../componentes/BannerAdminNaoConfigurado";
import {
  ErroSemConexao,
  KIND_GRUPO_MEMBROS,
  KIND_PUBLICACAO,
  type PoolConsultaEose,
  type PoolLike,
  TAG_D_MEMBROS,
  aprovarMembroGrupo,
  assinarEvento,
  configurarPool,
  consultarAteEose,
  ehContaNip07,
  entrarComNip07,
  limparConta,
  obterPubkey,
  removerMembroGrupo,
  temExtensaoNip07,
} from "./index";
import { useContaStore } from "../stores/conta";
import { useFeedStore } from "../stores/feed";
import { useInteracoesStore } from "../stores/interacoes";
import { usePedidosStore } from "../stores/pedidos";

const RELAY = "wss://relay.teste.local/";

function criarPoolEmMemoria(eventosIniciais: Event[] = []) {
  const publicados: Event[] = [];
  const eventos = [...eventosIniciais];
  const pool: PoolLike = {
    publish: (_relays, evt) => {
      publicados.push(evt);
      eventos.push(evt);
      return [Promise.resolve("ok")];
    },
    subscribeMany: () => ({ close: vi.fn() }),
    querySync: async (_relays, filtro) => {
      return eventos.filter((e) => {
        if (filtro.kinds && !filtro.kinds.includes(e.kind)) return false;
        if (filtro.authors && !filtro.authors.includes(e.pubkey)) return false;
        if (filtro.ids && !filtro.ids.includes(e.id)) return false;
        return true;
      });
    },
    get: async (_relays, filtro) => {
      const lista = await pool.querySync([RELAY], filtro);
      return lista.sort((a, b) => b.created_at - a.created_at)[0] ?? null;
    },
    close: vi.fn(),
  };
  return { pool, publicados, eventos };
}

afterEach(async () => {
  delete (globalThis as { nostr?: unknown }).nostr;
  await limparConta().catch(() => {});
  configurarPool({ pool: null });
  configurarAdminPubkeyParaTeste("");
  configurarCodigoConviteParaTeste("grupo");
  useContaStore.getState().resetarParaTeste();
  useFeedStore.getState().resetarParaTeste();
  useInteracoesStore.getState().resetarParaTeste();
  usePedidosStore.getState().resetarParaTeste();
});

describe("hardening de configuração e timeout no relay", () => {
  it("rejeita pubkey de 64 zeros em adminNaoConfigurado", () => {
    expect(adminNaoConfigurado("")).toBe(true);
    expect(adminNaoConfigurado("0".repeat(64))).toBe(true);
    expect(adminNaoConfigurado("a".repeat(64))).toBe(false);
  });

  it("consultarAteEose rejeita com ErroSemConexao quando o relay nunca fecha", async () => {
    const closeSpy = vi.fn();
    const poolPendurado: PoolConsultaEose = {
      subscribeManyEose: () => ({ close: closeSpy }),
    };

    await expect(
      consultarAteEose(poolPendurado, [RELAY], { kinds: [1] }, 30),
    ).rejects.toBeInstanceOf(ErroSemConexao);
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });
});

describe("NIP-07 para administrador no desktop", () => {
  it("autentica, assina eventos via window.nostr e permite sair sem arquivo local", async () => {
    const sk = generateSecretKey();
    const pk = getPublicKey(sk);
    configurarAdminPubkeyParaTeste(pk);

    expect(temExtensaoNip07()).toBe(false);
    (globalThis as { nostr?: unknown }).nostr = {
      getPublicKey: async () => pk,
      signEvent: async (tpl: EventTemplate) => finalizeEvent(tpl, sk),
    };
    expect(temExtensaoNip07()).toBe(true);

    const { pool } = criarPoolEmMemoria();
    configurarPool({ pool, relayUrl: RELAY });

    const ok = await useContaStore.getState().entrarComExtensao();
    expect(ok).toBe(true);
    expect(ehContaNip07()).toBe(true);
    expect(await obterPubkey()).toBe(pk);
    expect(useContaStore.getState().aprovado).toBe(true);
    expect(useContaStore.getState().usandoExtensao).toBe(true);

    const assinado = await assinarEvento({
      kind: KIND_PUBLICACAO,
      content: "Olá via NIP-07",
      tags: [],
    });
    expect(assinado.pubkey).toBe(pk);

    // Sair sem precisar baixar minha-conta.txt
    const erroSair = await useContaStore.getState().sair();
    expect(erroSair).toBeNull();
    expect(ehContaNip07()).toBe(false);
    expect(await obterPubkey()).toBeNull();
  });
});

describe("gestão de membros (aprovar, remover e multi-aparelho)", () => {
  it("remove membro, impede remover o admin e respeita estado mais novo do relay", async () => {
    const skAdmin = generateSecretKey();
    const pkAdmin = getPublicKey(skAdmin);
    const pkAlice = "1".repeat(64);
    const pkBob = "2".repeat(64);

    configurarAdminPubkeyParaTeste(pkAdmin);
    (globalThis as { nostr?: unknown }).nostr = {
      getPublicKey: async () => pkAdmin,
      signEvent: async (tpl: EventTemplate) => finalizeEvent(tpl, skAdmin),
    };
    await entrarComNip07();

    const listaInicial = finalizeEvent(
      {
        kind: KIND_GRUPO_MEMBROS,
        created_at: 1000,
        tags: [
          ["d", TAG_D_MEMBROS],
          ["p", pkAdmin],
          ["p", pkAlice],
          ["p", pkBob],
        ],
        content: "",
      },
      skAdmin,
    );
    const { pool, publicados } = criarPoolEmMemoria([listaInicial]);
    configurarPool({ pool, relayUrl: RELAY });

    await expect(removerMembroGrupo(pkAdmin, pkAdmin)).rejects.toThrow(
      "Não é possível remover o administrador do grupo.",
    );

    const aposRemocao = await removerMembroGrupo(pkAlice, pkAdmin);
    expect(aposRemocao).toContain(pkAdmin);
    expect(aposRemocao).toContain(pkBob);
    expect(aposRemocao).not.toContain(pkAlice);
    expect(publicados.length).toBe(1);

    // Aprovar um terceiro membro não ressuscita pkAlice
    const pkCarlos = "3".repeat(64);
    const aposAprovacao = await aprovarMembroGrupo(pkCarlos, pkAdmin);
    expect(aposAprovacao).toContain(pkCarlos);
    expect(aposAprovacao).toContain(pkBob);
    expect(aposAprovacao).not.toContain(pkAlice);
  });
});

describe("filtro de código de convite, atualizar nome e falha ao apagar", () => {
  it("filtra pedidos pendentes pelo VITE_INVITE_CODE configurado", () => {
    configurarCodigoConviteParaTeste("segredo-2026");
    usePedidosStore.setState({
      membros: [],
      ignorados: [],
      todosPedidos: [
        {
          id: "a".repeat(64),
          pubkey: "1".repeat(64),
          nome: "Convidada",
          convite: "segredo-2026",
          created_at: 100,
        },
        {
          id: "b".repeat(64),
          pubkey: "2".repeat(64),
          nome: "Spammer",
          convite: "grupo",
          created_at: 200,
        },
      ],
    });

    const pendentes = usePedidosStore.getState().obterPedidosPendentes();
    expect(pendentes.map((p) => p.nome)).toEqual(["Convidada"]);
  });

  it("atualizarNome publica kind 0 e atualiza conta e mapa de perfis do feed", async () => {
    const sk = generateSecretKey();
    const pk = getPublicKey(sk);
    (globalThis as { nostr?: unknown }).nostr = {
      getPublicKey: async () => pk,
      signEvent: async (tpl: EventTemplate) => finalizeEvent(tpl, sk),
    };
    const { pool, publicados } = criarPoolEmMemoria();
    configurarPool({ pool, relayUrl: RELAY });
    await entrarComNip07();
    useContaStore.setState({ pubkey: pk, nome: "Antigo" });

    const erro = await useContaStore.getState().atualizarNome("  Novo Nome  ");
    expect(erro).toBeNull();
    expect(useContaStore.getState().nome).toBe("Novo Nome");
    expect(useFeedStore.getState().perfis[pk]).toBe("Novo Nome");
    expect(publicados[0]?.kind).toBe(0);
    expect(JSON.parse(publicados[0].content)).toEqual({ name: "Novo Nome" });
  });

  it("apagarPublicacao restaura o item e mostra erro se a publicação no relay falhar", async () => {
    const sk = generateSecretKey();
    const pk = getPublicKey(sk);
    (globalThis as { nostr?: unknown }).nostr = {
      getPublicKey: async () => pk,
      signEvent: async (tpl: EventTemplate) => finalizeEvent(tpl, sk),
    };
    await entrarComNip07();
    useContaStore.setState({ pubkey: pk });

    const postId = "f".repeat(64);
    useFeedStore.setState({
      publicacoes: [
        { id: postId, pubkey: pk, content: "Oi", created_at: 50, tags: [] },
      ],
    });

    const poolComErro: PoolLike = {
      publish: () => [Promise.reject(new ErroSemConexao())],
      subscribeMany: () => ({ close: vi.fn() }),
      querySync: async () => [],
      get: async () => null,
      close: vi.fn(),
    };
    configurarPool({ pool: poolComErro, relayUrl: RELAY });

    const ok = await useFeedStore.getState().apagarPublicacao(postId);
    expect(ok).toBe(false);
    expect(useFeedStore.getState().publicacoes.map((p) => p.id)).toContain(
      postId,
    );
    expect(useFeedStore.getState().erro).toContain("Não foi possível apagar");
  });
});
