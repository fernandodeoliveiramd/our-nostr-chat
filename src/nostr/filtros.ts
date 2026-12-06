import type { Filter } from "nostr-tools/filter";

export const KIND_PERFIL = 0;
export const KIND_PUBLICACAO = 1;
export const KIND_APAGAR = 5;
export const KIND_REACAO = 7;
export const KIND_GRUPO_MEMBROS = 30000;
export const KIND_PEDIDO_ENTRADA = 30078;

export const TAG_D_MEMBROS = "membros";
export const TAG_D_PEDIDO = "cliente-nostr/pedido";

/**
 * Filtro para buscar a lista de membros publicada pelo administrador (§4.6 — kind 30000).
 */
export function criarFiltroMembros(
  adminPubkey: string,
  opcoes?: { semLimit?: boolean },
): Filter {
  return {
    kinds: [KIND_GRUPO_MEMBROS],
    authors: [adminPubkey],
    "#d": [TAG_D_MEMBROS],
    ...(opcoes?.semLimit ? {} : { limit: 1 }),
  };
}

/**
 * Filtro para listar pedidos de entrada no grupo (§4.7 — kind 30078).
 */
export function criarFiltroPedidos(opcoes?: { limit?: number }): Filter {
  return {
    kinds: [KIND_PEDIDO_ENTRADA],
    "#d": [TAG_D_PEDIDO],
    ...(opcoes?.limit ? { limit: opcoes.limit } : {}),
  };
}

/**
 * Filtro para buscar perfis (kind 0) de um conjunto de membros (§4.1).
 */
export function criarFiltroPerfis(pubkeys: string[]): Filter {
  return {
    kinds: [KIND_PERFIL],
    authors: pubkeys,
  };
}

/**
 * Filtro para buscar publicações do feed apenas de membros aprovados (§4.2 e §4.6).
 */
export function criarFiltroFeed(
  membros: string[],
  opcoes?: { limit?: number; until?: number; since?: number },
): Filter {
  return {
    kinds: [KIND_PUBLICACAO],
    authors: membros,
    ...(opcoes?.limit !== undefined ? { limit: opcoes.limit } : {}),
    ...(opcoes?.until !== undefined ? { until: opcoes.until } : {}),
    ...(opcoes?.since !== undefined ? { since: opcoes.since } : {}),
  };
}

/**
 * Filtro para buscar eventos de exclusão (kind 5 — NIP-09) emitidos pelos membros (§4.5).
 */
export function criarFiltroApagados(
  membros: string[],
  opcoes?: { since?: number; limit?: number },
): Filter {
  return {
    kinds: [KIND_APAGAR],
    authors: membros,
    ...(opcoes?.since !== undefined ? { since: opcoes.since } : {}),
    ...(opcoes?.limit !== undefined ? { limit: opcoes.limit } : {}),
  };
}

/**
 * Filtro para buscar comentários (kind 1), reações (kind 7) e exclusões (kind 5)
 * referentes a uma publicação, restrito aos membros do grupo (§4.3, §4.4, §4.5).
 */
export function criarFiltroInteracoes(
  idPublicacao: string,
  membros: string[],
): Filter {
  return {
    kinds: [KIND_PUBLICACAO, KIND_APAGAR, KIND_REACAO],
    "#e": [idPublicacao],
    authors: membros,
  };
}

/**
 * Filtro em lote para comentários (kind 1) e reações (kind 7) de várias publicações
 * de uma vez, restrito aos membros (§4.3, §4.4, §4.6). Exclusões (kind 5) vêm pelo
 * caminho já existente (`criarFiltroApagados`), pois apontam para o id do comentário
 * ou da reação, não da publicação.
 */
export function criarFiltroInteracoesLote(
  idsPublicacoes: string[],
  membros: string[],
  opcoes?: { since?: number },
): Filter {
  return {
    kinds: [KIND_PUBLICACAO, KIND_REACAO],
    "#e": idsPublicacoes,
    authors: membros,
    ...(opcoes?.since !== undefined ? { since: opcoes.since } : {}),
  };
}
