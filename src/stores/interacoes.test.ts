import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  finalizeEvent,
  generateSecretKey,
  getPublicKey,
  type Event,
} from "nostr-tools/pure";
import { definirModoEstritoNavegadorParaTeste } from "../nostr/chaves";
import {
  CLIENT_TAG,
  KIND_APAGAR,
  KIND_PUBLICACAO,
  KIND_REACAO,
  type PoolLike,
  agruparPorPublicacao,
  configurarPool,
  criarConta,
  criarFiltroInteracoesLote,
  idRaizDoComentario,
  limparConta,
  listarComentarios,
  resumirReacoes,
} from "../nostr";
import { useContaStore } from "./conta";
import { useInteracoesStore } from "./interacoes";

const ID_POST = "a".repeat(64);
const ID_OUTRO_POST = "b".repeat(64);

const skA = generateSecretKey();
const skB = generateSecretKey();
const skForaDoGrupo = generateSecretKey();
const pkA = getPublicKey(skA);
const pkB = getPublicKey(skB);
const pkFora = getPublicKey(skForaDoGrupo);
const MEMBROS = [pkA, pkB];

function reacao(sk: Uint8Array, content: string, created_at: number, id = ID_POST) {
  return finalizeEvent(
    {
      kind: KIND_REACAO,
      created_at,
      content,
      tags: [["e", id], ["p", pkA], CLIENT_TAG],
    },
    sk,
  );
}

function apagar(sk: Uint8Array, alvo: string, created_at = 100) {
  return finalizeEvent(
    { kind: KIND_APAGAR, created_at, content: "", tags: [["e", alvo]] },
    sk,
  );
}

function comentario(sk: Uint8Array, tags: string[][], created_at = 10) {
  return finalizeEvent(
    { kind: KIND_PUBLICACAO, created_at, content: "oi", tags },
    sk,
  );
}

function mapaApagados(...kind5: Event[]) {
  const m = new Map<string, Set<string>>();
  for (const k of kind5) {
    const conj = m.get(k.pubkey) ?? new Set<string>();
    for (const t of k.tags) if (t[0] === "e") conj.add(t[1]);
    m.set(k.pubkey, conj);
  }
  return m;
}

describe("T9 — reações (leitura)", () => {
  it("trocar de reação deixa só a última do autor", () => {
    const antiga = reacao(skA, "👍", 10);
    const nova = reacao(skA, "❤️", 20);
    const r = resumirReacoes([antiga, nova], ID_POST, MEMBROS, new Map());
    expect(r.contagens["❤️"]).toBe(1);
    expect(r.contagens["👍"]).toBe(0);
    expect(r.porAutor.get(pkA)?.id).toBe(nova.id);
  });

  it("kind 5 do mesmo autor remove a reação; kind 5 de outro autor não", () => {
    const rA = reacao(skA, "😂", 10);
    const doutro = apagar(skB, rA.id);
    expect(
      resumirReacoes([rA], ID_POST, MEMBROS, mapaApagados(doutro)).contagens["😂"],
    ).toBe(1);
    const proprio = apagar(skA, rA.id);
    expect(
      resumirReacoes([rA], ID_POST, MEMBROS, mapaApagados(proprio)).contagens["😂"],
    ).toBe(0);
  });

  it("descarta reação e comentário de quem não é membro", () => {
    const r = reacao(skForaDoGrupo, "❤️", 10);
    expect(resumirReacoes([r], ID_POST, MEMBROS, new Map()).contagens["❤️"]).toBe(0);
    const c = comentario(skForaDoGrupo, [["e", ID_POST, "", "root"]]);
    expect(listarComentarios([c], ID_POST, MEMBROS, new Map())).toHaveLength(0);
    expect(pkFora).not.toBe(pkA);
  });

  it("ignora conteúdo fora dos cinco emojis (inclusive '+')", () => {
    const eventos = ["+", "👎", "❤", "", "👍 "].map((c, i) => reacao(skA, c, 10 + i));
    const r = resumirReacoes(eventos, ID_POST, MEMBROS, new Map());
    expect(r.porAutor.size).toBe(0);
    expect(Object.values(r.contagens).every((n) => n === 0)).toBe(true);
  });

  it("o mesmo evento entregue duas vezes conta uma vez", () => {
    const r1 = reacao(skA, "🙏", 10);
    const r = resumirReacoes([r1, r1], ID_POST, MEMBROS, new Map());
    expect(r.contagens["🙏"]).toBe(1);
    const c = comentario(skA, [["e", ID_POST, "", "root"]]);
    expect(listarComentarios([c, c], ID_POST, MEMBROS, new Map())).toHaveLength(1);
  });

  it("agrupa por publicação alvo", () => {
    const g = agruparPorPublicacao([
      reacao(skA, "👍", 10, ID_POST),
      reacao(skB, "👍", 11, ID_OUTRO_POST),
      comentario(skA, [["e", ID_POST, "", "root"]]),
    ]);
    expect(g.get(ID_POST)?.reacoes).toHaveLength(1);
    expect(g.get(ID_POST)?.comentarios).toHaveLength(1);
    expect(g.get(ID_OUTRO_POST)?.reacoes).toHaveLength(1);
  });

  it("filtro em lote usa #e com vários ids e só membros", () => {
    const f = criarFiltroInteracoesLote([ID_POST, ID_OUTRO_POST], MEMBROS);
    expect(f["#e"]).toEqual([ID_POST, ID_OUTRO_POST]);
    expect(f.authors).toEqual(MEMBROS);
  });
});

describe("T9 — raiz do comentário", () => {
  it("marcador root", () => {
    const c = comentario(skA, [["e", ID_POST, "wss://r/", "root"], ["p", pkB]]);
    expect(idRaizDoComentario(c)).toBe(ID_POST);
  });

  it("única tag e sem marcador (outros clientes) vale como raiz", () => {
    expect(idRaizDoComentario(comentario(skA, [["e", ID_POST]]))).toBe(ID_POST);
  });

  it("resposta cuja raiz é outro post não aparece neste post", () => {
    const c = comentario(skA, [
      ["e", ID_OUTRO_POST, "", "root"],
      ["e", ID_POST, "", "reply"],
    ]);
    expect(idRaizDoComentario(c)).toBe(ID_OUTRO_POST);
    expect(listarComentarios([c], ID_POST, MEMBROS, new Map())).toHaveLength(0);
    // só "reply" apontando para este post, sem root: não é comentário dele
    const soReply = comentario(skA, [["e", ID_POST, "", "reply"]]);
    expect(listarComentarios([soReply], ID_POST, MEMBROS, new Map())).toHaveLength(0);
  });

  it("comentários saem do mais antigo para o mais novo", () => {
    const novo = comentario(skA, [["e", ID_POST, "", "root"]], 30);
    const velho = comentario(skB, [["e", ID_POST, "", "root"]], 20);
    expect(
      listarComentarios([novo, velho], ID_POST, MEMBROS, new Map()).map((e) => e.id),
    ).toEqual([velho.id, novo.id]);
  });
});

describe("T9 — store de interações", () => {
  let publicados: Event[];
  let falharKind1: boolean;
  let pkLocal: string;

  beforeEach(async () => {
    definirModoEstritoNavegadorParaTeste(false);
    await limparConta();
    useInteracoesStore.getState().resetarParaTeste();
    useContaStore.getState().resetarParaTeste();
    publicados = [];
    falharKind1 = false;
    const pool: PoolLike = {
      publish: (_r, event) => {
        if (falharKind1 && event.kind === KIND_PUBLICACAO) {
          return [Promise.reject(new Error("rede"))];
        }
        publicados.push(event);
        return [Promise.resolve("ok")];
      },
      subscribeMany: () => ({ close: vi.fn() }),
      querySync: async () => [],
      get: async () => null,
      close: vi.fn(),
    };
    configurarPool({ pool, relayUrl: "wss://relay.teste.local/" });
    pkLocal = await criarConta();
    useContaStore.setState({ pubkey: pkLocal, nome: "Eu" });
    useInteracoesStore.setState({ membros: [pkLocal, pkA] });
  });

  const post = () => ({ id: ID_POST, pubkey: pkA });
  const contagem = (emoji: string) =>
    resumirReacoes(
      Object.values(useInteracoesStore.getState().eventos),
      ID_POST,
      [pkLocal, pkA],
      useInteracoesStore.getState().apagados,
    ).contagens[emoji as "❤️"];

  it("descarta na entrada eventos de não-membros e deduplica por id", () => {
    const { adicionarEventos } = useInteracoesStore.getState();
    const dePessoaFora = reacao(skForaDoGrupo, "❤️", 10);
    const deMembro = reacao(skA, "❤️", 10);
    adicionarEventos([dePessoaFora, deMembro, deMembro]);
    adicionarEventos([deMembro]);
    expect(Object.keys(useInteracoesStore.getState().eventos)).toEqual([deMembro.id]);
  });

  it("trocar a reação publica kind 5 da anterior e depois a nova; tocar na mesma remove", async () => {
    const { alternarReacao } = useInteracoesStore.getState();
    expect(await alternarReacao(post(), "👍")).toBe(true);
    expect(contagem("👍")).toBe(1);

    expect(await alternarReacao(post(), "❤️")).toBe(true);
    expect(contagem("👍")).toBe(0);
    expect(contagem("❤️")).toBe(1);
    const kinds = publicados.map((e) => e.kind);
    expect(kinds).toEqual([KIND_REACAO, KIND_APAGAR, KIND_REACAO]);

    expect(await alternarReacao(post(), "❤️")).toBe(true);
    expect(contagem("❤️")).toBe(0);
    expect(publicados.at(-1)?.kind).toBe(KIND_APAGAR);
  });

  it("evita toque duplo enquanto a troca está em andamento", async () => {
    const { alternarReacao } = useInteracoesStore.getState();
    const primeira = alternarReacao(post(), "😮");
    const segunda = await alternarReacao(post(), "🙏");
    expect(segunda).toBe(false);
    await primeira;
    expect(contagem("😮")).toBe(1);
    expect(contagem("🙏")).toBe(0);
  });

  it("falha ao publicar reverte a reação e mostra erro", async () => {
    configurarPool({
      pool: {
        publish: () => [Promise.reject(new Error("rede"))],
        subscribeMany: () => ({ close: vi.fn() }),
        querySync: async () => [],
        get: async () => null,
        close: vi.fn(),
      },
    });
    const ok = await useInteracoesStore.getState().alternarReacao(post(), "😂");
    expect(ok).toBe(false);
    expect(contagem("😂")).toBe(0);
    expect(useInteracoesStore.getState().erro).toBeTruthy();
    expect(useInteracoesStore.getState().reacaoEmAndamento[ID_POST]).toBe(false);
  });

  it("comentário otimista: aparece na hora, marca erro e o reenvio funciona", async () => {
    falharKind1 = true;
    const status = await useInteracoesStore
      .getState()
      .enviarComentario(post(), "  Boa!  ");
    expect(status).toBe("erro");
    const lista = () =>
      listarComentarios(
        Object.values(useInteracoesStore.getState().eventos),
        ID_POST,
        [pkLocal, pkA],
        useInteracoesStore.getState().apagados,
      );
    expect(lista()).toHaveLength(1);
    const c = lista()[0];
    expect(c.content).toBe("Boa!");
    expect(c.tags).toContainEqual(["e", ID_POST, "wss://relay.teste.local/", "root"]);
    expect(c.tags).toContainEqual(["p", pkA]);
    expect(useInteracoesStore.getState().statusComentarios[c.id]).toBe("erro");

    falharKind1 = false;
    expect(await useInteracoesStore.getState().tentarNovamenteComentario(c.id)).toBe(true);
    expect(useInteracoesStore.getState().statusComentarios[c.id]).toBe("enviado");
    expect(publicados.some((e) => e.id === c.id)).toBe(true);
    expect(lista()).toHaveLength(1);
  });

  it("o autor apaga o próprio comentário (some na hora, publica kind 5)", async () => {
    await useInteracoesStore.getState().enviarComentario(post(), "apagar");
    const id = Object.keys(useInteracoesStore.getState().eventos)[0];
    expect(await useInteracoesStore.getState().apagarComentario(id)).toBe(true);
    expect(
      listarComentarios(
        Object.values(useInteracoesStore.getState().eventos),
        ID_POST,
        [pkLocal],
        useInteracoesStore.getState().apagados,
      ),
    ).toHaveLength(0);
    expect(publicados.at(-1)?.kind).toBe(KIND_APAGAR);
  });

  it("sincronizar busca em lotes de 50 e uma falha não derruba nada", async () => {
    const filtros: number[] = [];
    configurarPool({
      pool: {
        publish: () => [],
        subscribeMany: () => ({ close: vi.fn() }),
        querySync: async (_r, f) => {
          filtros.push(f["#e"]?.length ?? 0);
          return [];
        },
        get: async () => null,
        close: vi.fn(),
      },
    });
    const ids = Array.from({ length: 120 }, (_, i) => i.toString(16).padStart(64, "0"));
    await useInteracoesStore.getState().sincronizar(ids, MEMBROS);
    expect(filtros).toEqual([50, 50, 20]);
    useInteracoesStore.getState().encerrarAssinatura();

    configurarPool({
      pool: {
        publish: () => [],
        subscribeMany: () => ({ close: vi.fn() }),
        querySync: async () => {
          throw new Error("x");
        },
        get: async () => null,
        close: vi.fn(),
      },
    });
    await useInteracoesStore.getState().sincronizar([ID_OUTRO_POST], MEMBROS);
    expect(useInteracoesStore.getState().erro).toBeTruthy();
    useInteracoesStore.getState().encerrarAssinatura();
  });
});
