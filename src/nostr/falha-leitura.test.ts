import { afterEach, describe, expect, it, vi } from "vitest";
import type { Event } from "nostr-tools/pure";
import {
  ErroSemConexao,
  type PoolConsultaEose,
  type PoolLike,
  buscarEventoUnico,
  buscarEventos,
  configurarPool,
  consultarAteEose,
  criarPoolLike,
} from "./pool";
import { useContaStore } from "../stores/conta";
import { useFeedStore } from "../stores/feed";
import { usePedidosStore } from "../stores/pedidos";
import { configurarAdminPubkeyParaTeste } from "../config";

const FILTRO = { kinds: [1] };
const URL_RELAY = "wss://relay.invalido.test/";
const MOTIVO_EOSE = "closed automatically on eose";

function poolBaseCom(
  motivo: string,
  eventos: Event[] = [],
): PoolLike & PoolConsultaEose {
  return {
    publish: () => [],
    subscribeMany: () => ({ close: vi.fn() }),
    querySync: async () => [],
    get: async () => null,
    close: vi.fn(),
    subscribeManyEose: (_relays, _filtro, params) => {
      queueMicrotask(() => {
        for (const e of eventos) params.onevent?.(e);
        params.onclose?.([{ url: URL_RELAY, reason: motivo }]);
      });
      return { close: vi.fn() };
    },
  };
}

function eventoFalso(created_at: number): Event {
  return {
    id: "a".repeat(64),
    pubkey: "b".repeat(64),
    created_at,
    kind: 1,
    tags: [],
    content: "x",
    sig: "c".repeat(128),
  };
}

afterEach(() => {
  configurarPool({ pool: null });
  configurarAdminPubkeyParaTeste("");
  useFeedStore.getState().resetarParaTeste();
  usePedidosStore.getState().resetarParaTeste();
  useContaStore.getState().resetarParaTeste();
});

describe("leitura do relay — falha de conexão não vira lista vazia", () => {
  it.each([
    "relay connection failed",
    "relay connection timed out",
    "connection failed",
    "relay connection closed",
    "error: algo deu errado",
  ])("consultarAteEose rejeita com ErroSemConexao (%s)", async (motivo) => {
    await expect(
      consultarAteEose(poolBaseCom(motivo), [URL_RELAY], FILTRO),
    ).rejects.toBeInstanceOf(ErroSemConexao);
  });

  it("a mensagem do erro é amigável e em português", async () => {
    await expect(
      consultarAteEose(
        poolBaseCom("relay connection failed"),
        [URL_RELAY],
        FILTRO,
      ),
    ).rejects.toThrow("Sem conexão com o servidor.");
  });

  it("EOSE normal sem eventos devolve lista vazia", async () => {
    await expect(
      consultarAteEose(poolBaseCom(MOTIVO_EOSE), [URL_RELAY], FILTRO),
    ).resolves.toEqual([]);
  });

  it("EOSE normal com eventos devolve os eventos", async () => {
    const e = eventoFalso(10);
    await expect(
      consultarAteEose(poolBaseCom(MOTIVO_EOSE, [e]), [URL_RELAY], FILTRO),
    ).resolves.toEqual([e]);
  });

  it("buscarEventos e buscarEventoUnico propagam a falha do pool padrão", async () => {
    configurarPool({
      pool: criarPoolLike(poolBaseCom("relay connection failed")),
      relayUrl: URL_RELAY,
    });
    await expect(buscarEventos(FILTRO)).rejects.toBeInstanceOf(ErroSemConexao);
    await expect(buscarEventoUnico(FILTRO)).rejects.toBeInstanceOf(
      ErroSemConexao,
    );
  });

  it("buscarEventos e buscarEventoUnico com sucesso e zero eventos devolvem [] e null", async () => {
    configurarPool({
      pool: criarPoolLike(poolBaseCom(MOTIVO_EOSE)),
      relayUrl: URL_RELAY,
    });
    await expect(buscarEventos(FILTRO)).resolves.toEqual([]);
    await expect(buscarEventoUnico(FILTRO)).resolves.toBeNull();
  });
});

describe("stores sinalizam semConexao", () => {
  const ADMIN = "d".repeat(64);

  function configurarRelayCaido() {
    configurarAdminPubkeyParaTeste(ADMIN);
    configurarPool({
      pool: criarPoolLike(poolBaseCom("relay connection failed")),
      relayUrl: URL_RELAY,
    });
  }

  it("feed: falha ao carregar marca semConexao e não deixa publicações", async () => {
    configurarRelayCaido();
    await useFeedStore.getState().carregarInicial();
    const estado = useFeedStore.getState();
    expect(estado.semConexao).toBe(true);
    expect(estado.carregandoInicial).toBe(false);
    expect(estado.publicacoes).toEqual([]);
  });

  it("pedidos: falha ao carregar marca semConexao", async () => {
    configurarRelayCaido();
    await usePedidosStore.getState().carregar();
    expect(usePedidosStore.getState().semConexao).toBe(true);
  });

  it("espera: checagem que falha mantém a espera, sinaliza e não navega", async () => {
    configurarRelayCaido();
    useContaStore.setState({ pubkey: "e".repeat(64) });
    const aprovado = await useContaStore.getState().checarAprovacao();
    expect(aprovado).toBe(false);
    expect(useContaStore.getState().semConexao).toBe(true);
    expect(useContaStore.getState().aprovado).toBe(false);
  });
});
