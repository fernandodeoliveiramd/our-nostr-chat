import type { Event, VerifiedEvent } from "nostr-tools/pure";
import type { Filter } from "nostr-tools/filter";
import { SimplePool, type SubCloser } from "nostr-tools/pool";
import { CONFIG } from "../config";
import { obterPubkey } from "./chaves";
import {
  type NovoEventoInput,
  assinarEvento,
  criarInputEventoApagar,
  criarInputEventoMembros,
  criarInputEventoPedidoEntrada,
  criarInputEventoPerfil,
  criarInputEventoPublicacao,
  validarEvento,
} from "./eventos";
import {
  KIND_APAGAR,
  KIND_PEDIDO_ENTRADA,
  KIND_PERFIL,
  KIND_PUBLICACAO,
  TAG_D_MEMBROS,
  TAG_D_PEDIDO,
  criarFiltroApagados,
  criarFiltroFeed,
  criarFiltroMembros,
  criarFiltroPedidos,
  criarFiltroPerfis,
} from "./filtros";

export interface AssinaturaOpcoes {
  aoReceberEvento: (evento: VerifiedEvent) => void;
  aoFimDoHistorico?: () => void;
}

export interface PedidoEntrada {
  id: string;
  pubkey: string;
  nome: string;
  convite: string;
  created_at: number;
}

export type StatusEnvioPublicacao = "enviando" | "enviado" | "erro";

export interface PublicacaoFeed {
  id: string;
  pubkey: string;
  content: string;
  created_at: number;
  tags: string[][];
  statusEnvio?: StatusEnvioPublicacao;
  eventoAssinado?: VerifiedEvent;
}

export interface ResultadoPaginaFeed {
  publicacoes: PublicacaoFeed[];
  temMais: boolean;
  cursorUntil: number | null;
}

export interface PoolLike {
  publish: (relays: string[], event: Event) => Promise<string>[];
  subscribeMany: (
    relays: string[],
    filter: Filter,
    params: {
      onevent?: (evt: Event) => void;
      oneose?: () => void;
    },
  ) => SubCloser;
  querySync: (relays: string[], filter: Filter) => Promise<Event[]>;
  get: (relays: string[], filter: Filter) => Promise<Event | null>;
  close: (relays: string[]) => void;
}

/**
 * Falha ao ler do relay (conexão recusada, tempo esgotado ou assinatura encerrada com erro).
 * A mensagem já é voltada ao usuário, em português.
 */
export class ErroSemConexao extends Error {
  constructor(message = "Sem conexão com o servidor.") {
    super(message);
    this.name = "ErroSemConexao";
  }
}

/** Motivos de encerramento da assinatura que NÃO são falha (EOSE normal ou fechamento nosso). */
const MOTIVOS_ENCERRAMENTO_NORMAL = new Set([
  "closed automatically on eose",
  "closed by caller",
]);

/**
 * Parte do `SimplePool` do nostr-tools usada para consultas com EOSE.
 * `onclose` recebe o motivo de encerramento de cada relay.
 */
export interface PoolConsultaEose {
  subscribeManyEose: (
    relays: string[],
    filter: Filter,
    params: {
      onevent?: (evt: Event) => void;
      onclose?: (reasons: { url: string; reason: string }[]) => void;
    },
  ) => SubCloser;
}

/** Tempo máximo de espera por EOSE antes de considerar o servidor inacessível. */
export const TIMEOUT_CONSULTA_EOSE_MS = 10_000;

/**
 * Consulta única até o EOSE. Diferente de `querySync`, que engole falhas e devolve lista vazia,
 * rejeita com `ErroSemConexao` se a conexão falhar, se o relay encerrar a assinatura com erro
 * ou se não houver resposta até `timeoutMs`. Um EOSE normal sem eventos resolve com `[]`.
 */
export function consultarAteEose(
  pool: PoolConsultaEose,
  relays: string[],
  filter: Filter,
  timeoutMs: number = TIMEOUT_CONSULTA_EOSE_MS,
): Promise<Event[]> {
  return new Promise<Event[]>((resolve, reject) => {
    const eventos: Event[] = [];
    let finalizado = false;
    let assinatura: SubCloser | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const concluir = (fn: () => void) => {
      if (finalizado) return;
      finalizado = true;
      if (timer !== undefined) clearTimeout(timer);
      fn();
    };

    if (timeoutMs > 0 && Number.isFinite(timeoutMs)) {
      timer = setTimeout(() => {
        concluir(() => {
          try {
            assinatura?.close();
          } catch {
            // Ignora erro ao encerrar assinatura expirada
          }
          reject(new ErroSemConexao());
        });
      }, timeoutMs);
    }

    try {
      assinatura = pool.subscribeManyEose(relays, filter, {
        onevent: (evt) => {
          if (!finalizado) eventos.push(evt);
        },
        onclose: (motivos) => {
          const falhou = motivos.some(
            (m) => !MOTIVOS_ENCERRAMENTO_NORMAL.has(m.reason),
          );
          concluir(() => {
            if (falhou) {
              reject(new ErroSemConexao());
            } else {
              resolve(eventos);
            }
          });
        },
      });
    } catch {
      concluir(() => reject(new ErroSemConexao()));
    }
  });
}

/**
 * Adapta o `SimplePool` ao `PoolLike`, trocando `querySync`/`get` por versões que sinalizam falha.
 */
export function criarPoolLike(
  base: PoolLike & PoolConsultaEose,
  timeoutMs: number = TIMEOUT_CONSULTA_EOSE_MS,
): PoolLike {
  return {
    publish: (relays, event) => base.publish(relays, event),
    subscribeMany: (relays, filter, params) =>
      base.subscribeMany(relays, filter, params),
    querySync: (relays, filter) =>
      consultarAteEose(base, relays, filter, timeoutMs),
    get: async (relays, filter) => {
      const eventos = await consultarAteEose(
        base,
        relays,
        {
          ...filter,
          limit: 1,
        },
        timeoutMs,
      );
      eventos.sort((a, b) => b.created_at - a.created_at);
      return eventos[0] ?? null;
    },
    close: (relays) => base.close(relays),
  };
}

function criarInstanciaPoolPadrao(): PoolLike {
  const pool = new SimplePool({
    enablePing: true,
    enableReconnect: true,
  });
  pool.verifyEvent = (evt: Event) => validarEvento(evt);
  return criarPoolLike(pool);
}

let poolAtual: PoolLike | null = null;
let relayUrlAtual: string = CONFIG.relayUrl;

function obterPool(): PoolLike {
  if (!poolAtual) {
    poolAtual = criarInstanciaPoolPadrao();
  }
  return poolAtual;
}

/**
 * Retorna a URL do único relay configurado para o cliente.
 */
export function obterRelayUrl(): string {
  return relayUrlAtual;
}

/**
 * Permite substituir a instância do pool ou a URL do relay (útil para testes unitários).
 */
export function configurarPool(opcoes: {
  pool?: PoolLike | null;
  relayUrl?: string;
}): void {
  if (opcoes.pool !== undefined) {
    poolAtual = opcoes.pool;
  }
  if (opcoes.relayUrl !== undefined) {
    relayUrlAtual = opcoes.relayUrl;
  }
}

/**
 * Publica no relay único um evento que já foi assinado localmente.
 */
export async function publicarEventoAssinado(
  eventoAssinado: VerifiedEvent,
): Promise<VerifiedEvent> {
  const relayUrl = obterRelayUrl();
  const promessas = obterPool().publish([relayUrl], eventoAssinado);
  await Promise.all(promessas);
  return eventoAssinado;
}

/**
 * Assina um novo evento com a chave privada local (adicionando a tag `["client","cliente-nostr"]`)
 * e publica no relay único configurado.
 */
export async function publicar(input: NovoEventoInput): Promise<VerifiedEvent> {
  const eventoAssinado = await assinarEvento(input);
  return publicarEventoAssinado(eventoAssinado);
}

/**
 * Publica o perfil do usuário (§4.1 — kind 0 com `{"name":"<nome>"}`).
 */
export async function publicarPerfil(nome: string): Promise<VerifiedEvent> {
  return publicar(criarInputEventoPerfil(nome));
}

/**
 * Publica um pedido de entrada no grupo (§4.7 — kind 30078 com `d="cliente-nostr/pedido"`).
 */
export async function publicarPedidoEntrada(
  nome: string,
  convite: string,
): Promise<VerifiedEvent> {
  return publicar(criarInputEventoPedidoEntrada(nome, convite));
}

/**
 * Publica um texto no feed (§4.2 — kind 1).
 */
export async function publicarTexto(
  texto: string,
  tagsExtras: string[][] = [],
): Promise<VerifiedEvent> {
  return publicar(criarInputEventoPublicacao(texto, tagsExtras));
}

/**
 * Publica um evento de exclusão (§4.5 — kind 5, NIP-09: `["e","<id>"]`).
 */
export async function apagarEvento(idEvento: string): Promise<VerifiedEvent> {
  return publicar(criarInputEventoApagar(idEvento));
}

/**
 * Extrai os IDs de eventos referenciados nas tags `["e", "<id>"]` de um evento `kind 5` (NIP-09).
 */
export function extrairIdsApagadosDeEvento(evento: VerifiedEvent): string[] {
  if (evento.kind !== KIND_APAGAR) return [];
  const ids: string[] = [];
  for (const tag of evento.tags) {
    if (
      tag[0] === "e" &&
      typeof tag[1] === "string" &&
      /^[0-9a-f]{64}$/i.test(tag[1])
    ) {
      ids.push(tag[1].toLowerCase());
    }
  }
  return ids;
}

/**
 * Busca no relay os eventos `kind 5` emitidos pelos membros e retorna um mapa
 * `pubkeyAutor -> Set<idEventoApagado>`, garantindo que cada autor só possa apagar
 * os próprios eventos (§4.5).
 */
export async function buscarIdsApagadosPorAutor(
  membros: string[],
): Promise<Map<string, Set<string>>> {
  const membrosNormalizados = Array.from(
    new Set(
      membros
        .map((m) => m.trim().toLowerCase())
        .filter((m) => /^[0-9a-f]{64}$/.test(m)),
    ),
  );
  const mapa = new Map<string, Set<string>>();
  if (membrosNormalizados.length === 0) return mapa;

  const conjuntoMembros = new Set(membrosNormalizados);
  const eventos = await buscarEventos(
    criarFiltroApagados(membrosNormalizados, { limit: 500 }),
  );

  for (const evt of eventos) {
    const pk = evt.pubkey.toLowerCase();
    if (evt.kind !== KIND_APAGAR || !conjuntoMembros.has(pk)) continue;
    const ids = extrairIdsApagadosDeEvento(evt);
    if (ids.length === 0) continue;
    let conjunto = mapa.get(pk);
    if (!conjunto) {
      conjunto = new Set<string>();
      mapa.set(pk, conjunto);
    }
    for (const id of ids) {
      conjunto.add(id);
    }
  }

  return mapa;
}

/**
 * Extrai e valida os dados de um evento de pedido de entrada (`kind 30078`, `d="cliente-nostr/pedido"`).
 */
export function extrairPedidoEntrada(
  evento: VerifiedEvent,
): PedidoEntrada | null {
  if (evento.kind !== KIND_PEDIDO_ENTRADA) return null;
  const possuiTagD = evento.tags.some(
    (t) => t[0] === "d" && t[1] === TAG_D_PEDIDO,
  );
  if (!possuiTagD) return null;

  try {
    const parsed = JSON.parse(evento.content) as {
      nome?: unknown;
      convite?: unknown;
    };
    const nome = typeof parsed.nome === "string" ? parsed.nome.trim() : "";
    const convite =
      typeof parsed.convite === "string" ? parsed.convite.trim() : "";
    if (!nome) return null;
    return {
      id: evento.id,
      pubkey: evento.pubkey,
      nome,
      convite,
      created_at: evento.created_at,
    };
  } catch {
    return null;
  }
}

/**
 * Busca os pedidos de entrada (`kind 30078`, `d="cliente-nostr/pedido"`) no relay,
 * mantendo apenas o pedido mais recente de cada `pubkey`, ordenado do mais novo para o mais antigo.
 */
export async function buscarPedidosEntrada(
  limit = 100,
): Promise<PedidoEntrada[]> {
  const eventos = await buscarEventos(criarFiltroPedidos({ limit }));
  const porPubkey = new Map<string, PedidoEntrada>();

  for (const evt of eventos) {
    const pedido = extrairPedidoEntrada(evt);
    if (!pedido) continue;
    const existente = porPubkey.get(pedido.pubkey);
    if (!existente || pedido.created_at >= existente.created_at) {
      porPubkey.set(pedido.pubkey, pedido);
    }
  }

  return Array.from(porPubkey.values()).sort(
    (a, b) => b.created_at - a.created_at,
  );
}

/**
 * Extrai o `name` de um evento `kind 0` validado, ou retorna `null`.
 */
export function extrairNomeDeEventoPerfil(
  evento: VerifiedEvent,
): string | null {
  if (evento.kind !== KIND_PERFIL) return null;
  try {
    const dados = JSON.parse(evento.content) as { name?: unknown };
    if (typeof dados.name === "string" && dados.name.trim()) {
      return dados.name.trim();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Busca os perfis (`kind 0`) de um conjunto de `pubkeys` e devolve um mapa
 * `{ [pubkey]: nome }` considerando o evento mais recente de cada autor.
 */
export async function buscarPerfisMembros(
  pubkeys: string[],
): Promise<Record<string, string>> {
  const normalizadas = Array.from(
    new Set(
      pubkeys
        .map((p) => p.trim().toLowerCase())
        .filter((p) => /^[0-9a-f]{64}$/.test(p)),
    ),
  );
  if (normalizadas.length === 0) return {};

  const conjuntoAutores = new Set(normalizadas);
  const eventos = await buscarEventos(criarFiltroPerfis(normalizadas));
  const maisRecentePorPubkey = new Map<string, VerifiedEvent>();

  for (const evt of eventos) {
    const pk = evt.pubkey.toLowerCase();
    if (evt.kind !== KIND_PERFIL || !conjuntoAutores.has(pk)) continue;
    const atual = maisRecentePorPubkey.get(pk);
    if (!atual || evt.created_at >= atual.created_at) {
      maisRecentePorPubkey.set(pk, evt);
    }
  }

  const resultado: Record<string, string> = {};
  for (const [pk, evt] of maisRecentePorPubkey.entries()) {
    const nome = extrairNomeDeEventoPerfil(evt);
    if (nome) {
      resultado[pk] = nome;
    }
  }
  return resultado;
}

/**
 * Busca o nome de perfil mais recente (kind 0) de uma `pubkey` no relay.
 */
export async function buscarNomePerfil(pubkey: string): Promise<string | null> {
  const pk = pubkey.trim().toLowerCase();
  if (!pk) return null;
  const mapa = await buscarPerfisMembros([pk]);
  return mapa[pk] ?? null;
}

/**
 * Verifica se um evento `kind 1` é uma publicação raiz do feed (§4.2),
 * descartando comentários/respostas que possuem tag `["e", ...]` (§4.3).
 */
export function ehPublicacaoRaiz(evento: VerifiedEvent): boolean {
  if (evento.kind !== KIND_PUBLICACAO) return false;
  const possuiTagE = evento.tags.some((t) => t[0] === "e");
  return !possuiTagE;
}

/**
 * Busca uma página paginada de publicações raiz do feed (`kind 1` sem tag `"e"`),
 * restrita estritamente aos membros aprovados do grupo (§4.2, §4.6).
 *
 * Como comentários (`kind 1` com tag `"e"`) também consomem o `limit` pedido ao relay,
 * esta função continua buscando lotes a partir do evento bruto mais antigo recebido
 * enquanto não houver publicações raiz suficientes, declarando `temMais = false`
 * somente quando o relay devolver menos eventos brutos do que o limite pedido.
 */
export async function buscarPaginaFeedPaginada(
  membros: string[],
  opcoes?: {
    limit?: number;
    until?: number;
    since?: number;
    idsJaCarregados?: ReadonlySet<string>;
    apagadosPorAutor?: ReadonlyMap<string, ReadonlySet<string>>;
  },
): Promise<ResultadoPaginaFeed> {
  const membrosNormalizados = Array.from(
    new Set(
      membros
        .map((m) => m.trim().toLowerCase())
        .filter((m) => /^[0-9a-f]{64}$/.test(m)),
    ),
  );
  if (membrosNormalizados.length === 0) {
    return { publicacoes: [], temMais: false, cursorUntil: null };
  }

  const conjuntoMembros = new Set(membrosNormalizados);
  const metaRaiz = opcoes?.limit !== undefined ? Math.max(1, opcoes.limit) : 20;
  const limiteBaseLote = Math.max(metaRaiz, 20);

  const coletadosPorId = new Map<string, PublicacaoFeed>();
  const idsBrutosVistos = new Set<string>();
  let cursorAtual: number | undefined = opcoes?.until;
  let relayEsgotado = false;
  let menorCreatedAtBrutoGlobal: number | null =
    opcoes?.until !== undefined ? opcoes.until : null;
  let repeticoesMesmoTimestamp = 0;

  while (coletadosPorId.size < metaRaiz && !relayEsgotado) {
    const limitePedidoRelay = limiteBaseLote + repeticoesMesmoTimestamp;
    const eventosBrutos = await buscarEventos(
      criarFiltroFeed(membrosNormalizados, {
        limit: limitePedidoRelay,
        until: cursorAtual,
        since: opcoes?.since,
      }),
    );

    if (eventosBrutos.length < limitePedidoRelay) {
      relayEsgotado = true;
    }

    if (eventosBrutos.length === 0) {
      break;
    }

    let menorCreatedAtLote = Infinity;
    let novosBrutosNesteLote = 0;

    for (const evt of eventosBrutos) {
      if (evt.created_at < menorCreatedAtLote) {
        menorCreatedAtLote = evt.created_at;
      }
      if (!idsBrutosVistos.has(evt.id)) {
        idsBrutosVistos.add(evt.id);
        novosBrutosNesteLote++;
      }

      const pk = evt.pubkey.toLowerCase();
      // Defesa em profundidade: mesmo que o relay ignore o filtro authors, descarta não-membros
      if (!conjuntoMembros.has(pk)) continue;
      if (!ehPublicacaoRaiz(evt)) continue;
      const idPost = evt.id.toLowerCase();
      if (opcoes?.idsJaCarregados?.has(idPost)) continue;
      if (opcoes?.apagadosPorAutor?.get(pk)?.has(idPost)) continue;

      coletadosPorId.set(idPost, {
        id: idPost,
        pubkey: pk,
        content: evt.content,
        created_at: evt.created_at,
        tags: evt.tags.map((t) => [...t]),
      });
    }

    if (Number.isFinite(menorCreatedAtLote)) {
      menorCreatedAtBrutoGlobal =
        menorCreatedAtBrutoGlobal === null
          ? menorCreatedAtLote
          : Math.min(menorCreatedAtBrutoGlobal, menorCreatedAtLote);
    }

    if (coletadosPorId.size >= metaRaiz || relayEsgotado) {
      break;
    }

    // Avança o cursor a partir do evento bruto mais antigo recebido neste lote
    if (novosBrutosNesteLote === 0) {
      cursorAtual =
        (Number.isFinite(menorCreatedAtLote)
          ? menorCreatedAtLote
          : (cursorAtual ?? 0)) - 1;
      repeticoesMesmoTimestamp = 0;
    } else if (
      cursorAtual !== undefined &&
      menorCreatedAtLote === cursorAtual
    ) {
      cursorAtual = menorCreatedAtLote - 1;
      repeticoesMesmoTimestamp = 0;
    } else {
      const quantosNaFronteira = eventosBrutos.filter(
        (e) => e.created_at === menorCreatedAtLote,
      ).length;
      cursorAtual = menorCreatedAtLote;
      repeticoesMesmoTimestamp = quantosNaFronteira;
    }

    if (cursorAtual !== undefined && cursorAtual < 0) {
      relayEsgotado = true;
      break;
    }
  }

  const ordenados = Array.from(coletadosPorId.values()).sort((a, b) => {
    if (b.created_at !== a.created_at) return b.created_at - a.created_at;
    return a.id.localeCompare(b.id);
  });

  const publicacoes =
    opcoes?.limit !== undefined ? ordenados.slice(0, metaRaiz) : ordenados;
  const sobraramColetados = ordenados.length > publicacoes.length;
  const temMais = sobraramColetados || !relayEsgotado;

  let proximoCursor: number | null = null;
  if (temMais) {
    if (sobraramColetados && publicacoes.length > 0) {
      proximoCursor = publicacoes[publicacoes.length - 1].created_at;
    } else if (menorCreatedAtBrutoGlobal !== null) {
      proximoCursor = menorCreatedAtBrutoGlobal;
    } else if (publicacoes.length > 0) {
      proximoCursor = publicacoes[publicacoes.length - 1].created_at;
    }
  }

  return {
    publicacoes,
    temMais,
    cursorUntil: proximoCursor,
  };
}

/**
 * Busca uma página de publicações do feed (`kind 1` raiz) restrita estritamente
 * aos membros aprovados do grupo (§4.2, §4.6), ordenada do mais novo para o mais antigo.
 */
export async function buscarPaginaFeed(
  membros: string[],
  opcoes?: { limit?: number; until?: number; since?: number },
): Promise<PublicacaoFeed[]> {
  const resultado = await buscarPaginaFeedPaginada(membros, opcoes);
  return resultado.publicacoes;
}

export interface EstadoMembrosGrupo {
  membros: string[];
  createdAt: number;
}

function extrairMembrosDeEvento(
  evento: VerifiedEvent,
  adminNormalizado: string,
): string[] {
  const pubkeys = new Set<string>([adminNormalizado]);
  for (const tag of evento.tags) {
    if (
      tag[0] === "p" &&
      typeof tag[1] === "string" &&
      /^[0-9a-f]{64}$/i.test(tag[1])
    ) {
      pubkeys.add(tag[1].toLowerCase());
    }
  }
  return Array.from(pubkeys);
}

/**
 * Consulta o estado mais recente da lista de membros (`kind 30000`, `d="membros"`)
 * publicada pelo administrador, devolvendo também o `created_at` do evento.
 */
export async function buscarEstadoMembrosGrupo(
  adminPubkey: string = CONFIG.adminPubkey,
): Promise<EstadoMembrosGrupo> {
  const adminNormalizado = adminPubkey.trim().toLowerCase();
  if (!adminNormalizado) return { membros: [], createdAt: 0 };
  const eventos = await buscarEventos(criarFiltroMembros(adminNormalizado));
  const eventosMembros = eventos.filter(
    (evt) =>
      evt.pubkey.toLowerCase() === adminNormalizado &&
      evt.tags.some((t) => t[0] === "d" && t[1] === TAG_D_MEMBROS),
  );
  if (eventosMembros.length === 0) {
    return { membros: [adminNormalizado], createdAt: 0 };
  }

  const maisRecente = [...eventosMembros].sort(
    (a, b) => b.created_at - a.created_at,
  )[0];
  return {
    membros: extrairMembrosDeEvento(maisRecente, adminNormalizado),
    createdAt: maisRecente.created_at,
  };
}

/**
 * Consulta a lista de membros publicada pelo administrador (§4.6 — kind 30000, `d="membros"`)
 * e retorna as pubkeys aprovadas. Só aceita eventos efetivamente assinados por `adminPubkey`.
 */
export async function buscarMembrosGrupo(
  adminPubkey: string = CONFIG.adminPubkey,
): Promise<string[]> {
  const estado = await buscarEstadoMembrosGrupo(adminPubkey);
  return estado.membros;
}

/**
 * Assina atualizações em tempo real da lista de membros (`kind 30000`, `d="membros"`)
 * assinadas exclusivamente pelo administrador.
 */
export function assinarMembrosGrupo(
  aoAtualizar: (membros: string[]) => void,
  adminPubkey: string = CONFIG.adminPubkey,
): SubCloser {
  const adminNormalizado = adminPubkey.trim().toLowerCase();
  if (!adminNormalizado) {
    return { close: () => {} };
  }
  let maiorCreatedAt = -1;
  return assinarRelay(
    criarFiltroMembros(adminNormalizado, { semLimit: true }),
    {
      aoReceberEvento: (evt) => {
        if (evt.pubkey.toLowerCase() !== adminNormalizado) return;
        const ehListaMembros = evt.tags.some(
          (t) => t[0] === "d" && t[1] === TAG_D_MEMBROS,
        );
        if (!ehListaMembros) return;
        if (evt.created_at < maiorCreatedAt) return;
        maiorCreatedAt = evt.created_at;
        aoAtualizar(extrairMembrosDeEvento(evt, adminNormalizado));
      },
    },
  );
}

/**
 * Publica a lista de membros do grupo (§4.6 — kind 30000, `d="membros"`).
 * Só permite a publicação se a conta local for a do administrador.
 */
export async function publicarMembrosGrupo(
  pubkeysMembros: string[],
  adminPubkey: string = CONFIG.adminPubkey,
  createdAt?: number,
): Promise<VerifiedEvent> {
  const pubkeyLocal = await obterPubkey();
  const adminNormalizado = adminPubkey.trim().toLowerCase();
  if (!pubkeyLocal || !adminNormalizado || pubkeyLocal !== adminNormalizado) {
    throw new Error("Apenas o administrador pode atualizar a lista do grupo.");
  }
  const todos = Array.from(new Set([adminNormalizado, ...pubkeysMembros]));
  const input = criarInputEventoMembros(todos);
  return publicar(
    createdAt !== undefined ? { ...input, created_at: createdAt } : input,
  );
}

interface CacheMembrosLocal {
  membros: string[];
  removidos: string[];
  createdAt: number;
}

const CHAVE_MEMBROS_CONHECIDOS = "cliente-nostr:membros-conhecidos";

function normalizarListaHex(lista: unknown): string[] {
  if (!Array.isArray(lista)) return [];
  return Array.from(
    new Set(
      lista
        .filter((m): m is string => typeof m === "string")
        .map((m) => m.trim().toLowerCase())
        .filter((m) => /^[0-9a-f]{64}$/.test(m)),
    ),
  );
}

function lerCacheMembrosLocal(): CacheMembrosLocal {
  try {
    if (typeof localStorage === "undefined") {
      return { membros: [], removidos: [], createdAt: 0 };
    }
    const bruto = localStorage.getItem(CHAVE_MEMBROS_CONHECIDOS);
    if (!bruto) return { membros: [], removidos: [], createdAt: 0 };
    const parsed: unknown = JSON.parse(bruto);
    // Compatibilidade com o formato antigo (array simples de pubkeys)
    if (Array.isArray(parsed)) {
      return {
        membros: normalizarListaHex(parsed),
        removidos: [],
        createdAt: 0,
      };
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      return {
        membros: normalizarListaHex(obj.membros),
        removidos: normalizarListaHex(obj.removidos),
        createdAt:
          typeof obj.createdAt === "number" && Number.isFinite(obj.createdAt)
            ? obj.createdAt
            : 0,
      };
    }
    return { membros: [], removidos: [], createdAt: 0 };
  } catch {
    return { membros: [], removidos: [], createdAt: 0 };
  }
}

function gravarCacheMembrosLocal(cache: CacheMembrosLocal): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(CHAVE_MEMBROS_CONHECIDOS, JSON.stringify(cache));
  } catch {
    // Sem armazenamento local: segue só com a lista do relay.
  }
}

function resolverBaseMembrosParaAtualizacao(
  estadoRelay: EstadoMembrosGrupo,
  cacheLocal: CacheMembrosLocal,
): { base: string[]; removidos: Set<string> } {
  // Se o relay devolveu uma lista estritamente mais nova do que a conhecida neste aparelho
  // (ex.: alteração feita em outro aparelho do admin), confiamos no estado do relay.
  if (estadoRelay.createdAt > cacheLocal.createdAt) {
    return { base: estadoRelay.membros, removidos: new Set() };
  }

  // Caso contrário, unimos o que veio do relay com o último estado local conhecido,
  // respeitando remoções já feitas neste aparelho para evitar perder membros em leitura incompleta.
  const removidos = new Set(cacheLocal.removidos);
  const combinados = new Set<string>([
    ...cacheLocal.membros.filter((m) => !removidos.has(m)),
    ...estadoRelay.membros.filter((m) => !removidos.has(m)),
  ]);
  return { base: Array.from(combinados), removidos };
}

/**
 * Aprova um novo membro no grupo: lê a lista atual de membros do relay,
 * adiciona a nova `pubkey` e republica o `kind 30000` (`d="membros"`).
 */
export async function aprovarMembroGrupo(
  novaPubkey: string,
  adminPubkey: string = CONFIG.adminPubkey,
): Promise<string[]> {
  const pubkeyLimpa = novaPubkey.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(pubkeyLimpa)) {
    throw new Error("Identificador de conta inválido.");
  }
  const estadoRelay = await buscarEstadoMembrosGrupo(adminPubkey);
  const cacheLocal = lerCacheMembrosLocal();
  const { base, removidos } = resolverBaseMembrosParaAtualizacao(
    estadoRelay,
    cacheLocal,
  );
  removidos.delete(pubkeyLimpa);

  const listaAtualizada = Array.from(new Set([...base, pubkeyLimpa]));
  const proximoTs = Math.max(
    Math.floor(Date.now() / 1000),
    estadoRelay.createdAt + 1,
    cacheLocal.createdAt + 1,
  );
  const publicado = await publicarMembrosGrupo(
    listaAtualizada,
    adminPubkey,
    proximoTs,
  );
  gravarCacheMembrosLocal({
    membros: listaAtualizada,
    removidos: Array.from(removidos),
    createdAt: publicado.created_at,
  });
  return listaAtualizada;
}

/**
 * Remove um membro do grupo: lê a lista atual do relay, retira a `pubkey` informada
 * e republica o `kind 30000` (`d="membros"`). Nunca permite remover o próprio administrador.
 */
export async function removerMembroGrupo(
  pubkeyParaRemover: string,
  adminPubkey: string = CONFIG.adminPubkey,
): Promise<string[]> {
  const pubkeyLimpa = pubkeyParaRemover.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(pubkeyLimpa)) {
    throw new Error("Identificador de conta inválido.");
  }
  const adminNormalizado = adminPubkey.trim().toLowerCase();
  if (adminNormalizado && pubkeyLimpa === adminNormalizado) {
    throw new Error("Não é possível remover o administrador do grupo.");
  }

  const estadoRelay = await buscarEstadoMembrosGrupo(adminPubkey);
  const cacheLocal = lerCacheMembrosLocal();
  const { base, removidos } = resolverBaseMembrosParaAtualizacao(
    estadoRelay,
    cacheLocal,
  );
  removidos.add(pubkeyLimpa);

  const listaAtualizada = base.filter((m) => m !== pubkeyLimpa);
  const proximoTs = Math.max(
    Math.floor(Date.now() / 1000),
    estadoRelay.createdAt + 1,
    cacheLocal.createdAt + 1,
  );
  const publicado = await publicarMembrosGrupo(
    listaAtualizada,
    adminPubkey,
    proximoTs,
  );
  const listaFinal = Array.from(
    new Set(adminNormalizado ? [adminNormalizado, ...listaAtualizada] : listaAtualizada),
  );
  gravarCacheMembrosLocal({
    membros: listaFinal,
    removidos: Array.from(removidos),
    createdAt: publicado.created_at,
  });
  return listaFinal;
}

/**
 * Verifica se uma `pubkey` já consta na lista de membros aprovados pelo administrador.
 */
export async function verificarMembroAprovado(
  pubkey: string,
  adminPubkey: string = CONFIG.adminPubkey,
): Promise<boolean> {
  const pubkeyNormalizada = pubkey.trim().toLowerCase();
  const adminNormalizado = adminPubkey.trim().toLowerCase();
  if (!pubkeyNormalizada) return false;
  if (adminNormalizado && pubkeyNormalizada === adminNormalizado) return true;
  if (!adminNormalizado) return false;
  const membros = await buscarMembrosGrupo(adminNormalizado);
  return membros.includes(pubkeyNormalizada);
}

/**
 * Abre uma assinatura no relay único. Todo evento recebido passa obrigatoriamente
 * por `validarEvento` (`verifyEvent`) antes de ser entregue ao callback `aoReceberEvento`.
 */
export function assinarRelay(
  filtro: Filter,
  opcoes: AssinaturaOpcoes,
): SubCloser {
  const relayUrl = obterRelayUrl();
  return obterPool().subscribeMany([relayUrl], filtro, {
    onevent(eventoRecebido: Event) {
      if (!validarEvento(eventoRecebido)) {
        return;
      }
      opcoes.aoReceberEvento(eventoRecebido);
    },
    oneose() {
      opcoes.aoFimDoHistorico?.();
    },
  });
}

/**
 * Busca uma lista de eventos no relay único, filtrando e descartando qualquer
 * evento cuja assinatura não passe em `validarEvento` (`verifyEvent`).
 */
export async function buscarEventos(filtro: Filter): Promise<VerifiedEvent[]> {
  const relayUrl = obterRelayUrl();
  const recebidos = await obterPool().querySync([relayUrl], filtro);
  // querySync do pool padrão rejeita com ErroSemConexao em falha; lista vazia = EOSE sem eventos
  return recebidos.filter((evt): evt is VerifiedEvent => validarEvento(evt));
}

/**
 * Busca um único evento no relay único e garante que passe por `validarEvento` (`verifyEvent`).
 */
export async function buscarEventoUnico(
  filtro: Filter,
): Promise<VerifiedEvent | null> {
  const relayUrl = obterRelayUrl();
  const recebido = await obterPool().get([relayUrl], filtro);
  if (!recebido || !validarEvento(recebido)) {
    return null;
  }
  return recebido;
}

/**
 * Fecha a conexão com o relay único.
 */
export function fecharPool(): void {
  if (poolAtual) {
    poolAtual.close([obterRelayUrl()]);
    poolAtual = null;
  }
}
