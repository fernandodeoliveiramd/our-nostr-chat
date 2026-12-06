import type { Event } from "nostr-tools/pure";
import { type EmojiReacao, EMOJIS_REACAO, ehEmojiReacao } from "./eventos";
import { KIND_PUBLICACAO, KIND_REACAO } from "./filtros";

/** Mapa `pubkey do autor -> ids que ele mesmo apagou` (§4.5). */
export type ApagadosPorAutor = Map<string, Set<string>>;

export interface ReacaoValida {
  id: string;
  pubkey: string;
  emoji: EmojiReacao;
  created_at: number;
}

export interface ResumoReacoes {
  contagens: Record<EmojiReacao, number>;
  /** Reação vigente de cada autor (pubkey em minúsculas). */
  porAutor: Map<string, ReacaoValida>;
}

const HEX64 = /^[0-9a-f]{64}$/i;

function idsDasTagsE(evento: Pick<Event, "tags">): string[][] {
  return evento.tags.filter(
    (t) => t[0] === "e" && typeof t[1] === "string" && HEX64.test(t[1]),
  );
}

/**
 * Descobre a qual publicação um kind 1 comenta (NIP-10, um nível).
 * - Com marcador `root`: vale o id marcado.
 * - Sem nenhum marcador e com uma única tag `e` (outros clientes): essa é a raiz.
 * - Qualquer outro caso (várias `e` sem marcador, só `reply`) não é comentário nosso.
 */
export function idRaizDoComentario(evento: Pick<Event, "kind" | "tags">): string | null {
  if (evento.kind !== KIND_PUBLICACAO) return null;
  const es = idsDasTagsE(evento);
  if (es.length === 0) return null;
  const raiz = es.find((t) => t[3] === "root");
  if (raiz) return raiz[1].toLowerCase();
  if (es.length === 1 && !es[0][3]) return es[0][1].toLowerCase();
  return null;
}

export function ehComentarioDe(
  evento: Pick<Event, "kind" | "tags">,
  idPublicacao: string,
): boolean {
  return idRaizDoComentario(evento) === idPublicacao.toLowerCase();
}

/** Publicação alvo de uma reação (NIP-25: a última tag `e`), ou null se inválida. */
export function idAlvoDaReacao(
  evento: Pick<Event, "kind" | "tags" | "content">,
): string | null {
  if (evento.kind !== KIND_REACAO || !ehEmojiReacao(evento.content)) return null;
  const es = idsDasTagsE(evento);
  if (es.length === 0) return null;
  return es[es.length - 1][1].toLowerCase();
}

export function foiApagadoPeloAutor(
  apagados: ApagadosPorAutor,
  pubkey: string,
  id: string,
): boolean {
  return apagados.get(pubkey.toLowerCase())?.has(id.toLowerCase()) ?? false;
}

function reacaoMaisRecente(a: ReacaoValida, b: ReacaoValida): boolean {
  if (a.created_at !== b.created_at) return a.created_at > b.created_at;
  return a.id > b.id;
}

/**
 * Resume as reações de uma publicação: ignora quem não é membro, conteúdo fora dos cinco
 * emojis (inclusive "+"), reações apagadas pelo próprio autor e duplicatas por id; de cada
 * autor conta só a mais recente.
 */
export function resumirReacoes(
  eventos: Iterable<Event>,
  idPublicacao: string,
  membros: Iterable<string>,
  apagados: ApagadosPorAutor,
): ResumoReacoes {
  const conjuntoMembros = new Set(Array.from(membros, (m) => m.toLowerCase()));
  const alvo = idPublicacao.toLowerCase();
  const vistos = new Set<string>();
  const porAutor = new Map<string, ReacaoValida>();

  for (const evt of eventos) {
    const id = evt.id.toLowerCase();
    if (vistos.has(id)) continue;
    vistos.add(id);
    const pk = evt.pubkey.toLowerCase();
    if (!conjuntoMembros.has(pk)) continue;
    if (idAlvoDaReacao(evt) !== alvo) continue;
    if (foiApagadoPeloAutor(apagados, pk, id)) continue;
    const candidata: ReacaoValida = {
      id,
      pubkey: pk,
      emoji: evt.content as EmojiReacao,
      created_at: evt.created_at,
    };
    const atual = porAutor.get(pk);
    if (!atual || reacaoMaisRecente(candidata, atual)) porAutor.set(pk, candidata);
  }

  const contagens = Object.fromEntries(
    EMOJIS_REACAO.map((e) => [e, 0]),
  ) as Record<EmojiReacao, number>;
  for (const r of porAutor.values()) contagens[r.emoji] += 1;
  return { contagens, porAutor };
}

/**
 * Comentários de uma publicação, do mais antigo para o mais novo, sem duplicatas,
 * apenas de membros e sem os apagados pelo próprio autor.
 */
export function listarComentarios(
  eventos: Iterable<Event>,
  idPublicacao: string,
  membros: Iterable<string>,
  apagados: ApagadosPorAutor,
): Event[] {
  const conjuntoMembros = new Set(Array.from(membros, (m) => m.toLowerCase()));
  const porId = new Map<string, Event>();
  for (const evt of eventos) {
    const id = evt.id.toLowerCase();
    if (porId.has(id)) continue;
    const pk = evt.pubkey.toLowerCase();
    if (!conjuntoMembros.has(pk)) continue;
    if (!ehComentarioDe(evt, idPublicacao)) continue;
    if (foiApagadoPeloAutor(apagados, pk, id)) continue;
    porId.set(id, evt);
  }
  return Array.from(porId.values()).sort((a, b) =>
    a.created_at !== b.created_at
      ? a.created_at - b.created_at
      : a.id.localeCompare(b.id),
  );
}

export interface InteracoesDaPublicacao {
  comentarios: Event[];
  reacoes: Event[];
}

/**
 * Agrupa comentários e reações por id da publicação alvo (uma passada só),
 * para a interface não varrer todos os eventos a cada cartão.
 */
export function agruparPorPublicacao(
  eventos: Iterable<Event>,
): Map<string, InteracoesDaPublicacao> {
  const grupos = new Map<string, InteracoesDaPublicacao>();
  const obter = (id: string) => {
    let g = grupos.get(id);
    if (!g) {
      g = { comentarios: [], reacoes: [] };
      grupos.set(id, g);
    }
    return g;
  };
  for (const evt of eventos) {
    if (evt.kind === KIND_REACAO) {
      const alvo = idAlvoDaReacao(evt);
      if (alvo) obter(alvo).reacoes.push(evt);
    } else if (evt.kind === KIND_PUBLICACAO) {
      const raiz = idRaizDoComentario(evt);
      if (raiz) obter(raiz).comentarios.push(evt);
    }
  }
  return grupos;
}
