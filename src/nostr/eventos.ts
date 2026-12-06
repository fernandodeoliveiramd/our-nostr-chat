import {
  type Event,
  type EventTemplate,
  type VerifiedEvent,
  verifyEvent,
} from "nostr-tools/pure";
import { assinarComChaveLocalInterna } from "./chaves";
import {
  KIND_APAGAR,
  KIND_GRUPO_MEMBROS,
  KIND_PEDIDO_ENTRADA,
  KIND_PERFIL,
  KIND_PUBLICACAO,
  KIND_REACAO,
  TAG_D_MEMBROS,
  TAG_D_PEDIDO,
} from "./filtros";

/**
 * Todo evento publicado pelo cliente leva a tag `["client", "cliente-nostr"]` (§4 de SPEC.md).
 */
export const CLIENT_TAG: [string, string] = ["client", "cliente-nostr"];

export interface NovoEventoInput {
  kind: number;
  content: string;
  tags?: string[][];
  created_at?: number;
}

/**
 * Garante que a tag `["client", "cliente-nostr"]` esteja presente na lista de tags,
 * sem duplicá-la caso já tenha sido informada.
 */
export function garantirTagCliente(tags: string[][] = []): string[][] {
  const jaPossuiTagCliente = tags.some(
    (tag) => tag[0] === CLIENT_TAG[0] && tag[1] === CLIENT_TAG[1],
  );
  if (jaPossuiTagCliente) {
    return tags.map((tag) => [...tag]);
  }
  return [...tags.map((tag) => [...tag]), [...CLIENT_TAG]];
}

/**
 * Monta os dados de um evento de perfil (§4.1 — kind 0: `{"name":"<nome>"}`).
 */
export function criarInputEventoPerfil(nome: string): NovoEventoInput {
  const nomeLimpo = nome.trim();
  if (!nomeLimpo) {
    throw new Error("Informe como você quer ser chamado.");
  }
  return {
    kind: KIND_PERFIL,
    content: JSON.stringify({ name: nomeLimpo }),
    tags: [],
  };
}

/**
 * Monta os dados de um evento de pedido de entrada (§4.7 — kind 30078:
 * `["d","cliente-nostr/pedido"]`, `content: {"nome":"...","convite":"<código>"}`).
 */
export function criarInputEventoPedidoEntrada(
  nome: string,
  convite: string,
): NovoEventoInput {
  const nomeLimpo = nome.trim();
  const conviteLimpo = convite.trim();
  if (!nomeLimpo) {
    throw new Error("Informe como você quer ser chamado.");
  }
  if (!conviteLimpo) {
    throw new Error("Link de convite inválido.");
  }
  return {
    kind: KIND_PEDIDO_ENTRADA,
    tags: [["d", TAG_D_PEDIDO]],
    content: JSON.stringify({ nome: nomeLimpo, convite: conviteLimpo }),
  };
}

/**
 * Monta os dados da lista de membros do grupo (§4.6 — kind 30000:
 * `["d","membros"]` + uma tag `["p","<pubkey>"]` por membro).
 */
export function criarInputEventoMembros(
  pubkeysMembros: string[],
): NovoEventoInput {
  const unicos = Array.from(
    new Set(
      pubkeysMembros
        .map((p) => p.trim().toLowerCase())
        .filter((p) => /^[0-9a-f]{64}$/.test(p)),
    ),
  );
  if (unicos.length === 0) {
    throw new Error("A lista do grupo precisa conter pelo menos um membro.");
  }
  return {
    kind: KIND_GRUPO_MEMBROS,
    tags: [["d", TAG_D_MEMBROS], ...unicos.map((pubkey) => ["p", pubkey])],
    content: "",
  };
}

/**
 * Monta os dados de uma publicação raiz (§4.2 — kind 1).
 */
export function criarInputEventoPublicacao(
  texto: string,
  tagsExtras: string[][] = [],
): NovoEventoInput {
  const textoLimpo = texto.trim();
  if (!textoLimpo) {
    throw new Error("Escreva algo antes de publicar.");
  }
  return {
    kind: KIND_PUBLICACAO,
    content: textoLimpo,
    tags: tagsExtras.map((t) => [...t]),
  };
}

export const EMOJIS_REACAO = ["❤️", "👍", "😂", "😮", "🙏"] as const;
export type EmojiReacao = (typeof EMOJIS_REACAO)[number];

export function ehEmojiReacao(valor: unknown): valor is EmojiReacao {
  return (
    typeof valor === "string" &&
    (EMOJIS_REACAO as readonly string[]).includes(valor)
  );
}

function exigirHex64(valor: string, mensagem: string): string {
  const limpo = valor.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(limpo)) throw new Error(mensagem);
  return limpo;
}

/**
 * Monta os dados de um comentário (§4.3 — kind 1, NIP-10: `e` com marcador `root` + `p` do autor).
 */
export function criarInputEventoComentario(
  texto: string,
  idPublicacao: string,
  autorPublicacao: string,
  relayUrl: string,
): NovoEventoInput {
  const textoLimpo = texto.trim();
  if (!textoLimpo) {
    throw new Error("Escreva algo antes de comentar.");
  }
  const id = exigirHex64(idPublicacao, "Identificador da publicação inválido.");
  const autor = exigirHex64(autorPublicacao, "Autor da publicação inválido.");
  return {
    kind: KIND_PUBLICACAO,
    content: textoLimpo,
    tags: [
      ["e", id, relayUrl, "root"],
      ["p", autor],
    ],
  };
}

/**
 * Monta os dados de uma reação (§4.4 — kind 7 com um dos cinco emojis).
 */
export function criarInputEventoReacao(
  emoji: string,
  idPublicacao: string,
  autorPublicacao: string,
  created_at?: number,
): NovoEventoInput {
  if (!ehEmojiReacao(emoji)) {
    throw new Error("Reação inválida.");
  }
  const id = exigirHex64(idPublicacao, "Identificador da publicação inválido.");
  const autor = exigirHex64(autorPublicacao, "Autor da publicação inválido.");
  return {
    kind: KIND_REACAO,
    content: emoji,
    tags: [
      ["e", id],
      ["p", autor],
    ],
    ...(created_at !== undefined ? { created_at } : {}),
  };
}

/**
 * Monta os dados de um evento de exclusão (§4.5 — kind 5, NIP-09: `["e","<id>"]`).
 */
export function criarInputEventoApagar(idEvento: string): NovoEventoInput {
  const idLimpo = idEvento.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(idLimpo)) {
    throw new Error("Identificador da publicação inválido.");
  }
  return {
    kind: KIND_APAGAR,
    tags: [["e", idLimpo]],
    content: "",
  };
}

/**
 * Monta e assina um evento Nostr usando a chave privada local armazenada no IndexedDB.
 * Inclui automaticamente a tag `["client", "cliente-nostr"]`.
 */
export async function assinarEvento(
  input: NovoEventoInput,
): Promise<VerifiedEvent> {
  const template: EventTemplate = {
    kind: input.kind,
    content: input.content,
    tags: garantirTagCliente(input.tags ?? []),
    created_at: input.created_at ?? Math.floor(Date.now() / 1000),
  };

  return assinarComChaveLocalInterna(template);
}

function estruturaEventoValida(candidato: unknown): candidato is Event {
  if (!candidato || typeof candidato !== "object") return false;
  const evt = candidato as Record<string, unknown>;
  if (typeof evt.id !== "string" || evt.id.length !== 64) return false;
  if (typeof evt.pubkey !== "string" || evt.pubkey.length !== 64) return false;
  if (typeof evt.sig !== "string" || evt.sig.length !== 128) return false;
  if (typeof evt.created_at !== "number" || !Number.isFinite(evt.created_at)) {
    return false;
  }
  if (typeof evt.kind !== "number" || !Number.isInteger(evt.kind)) return false;
  if (typeof evt.content !== "string") return false;
  if (!Array.isArray(evt.tags)) return false;
  for (const tag of evt.tags) {
    if (!Array.isArray(tag) || !tag.every((item) => typeof item === "string")) {
      return false;
    }
  }
  return true;
}

/**
 * Valida a estrutura e a assinatura criptográfica (`verifyEvent`) de qualquer evento recebido.
 *
 * Nota de segurança: `nostr-tools` armazena em cache um símbolo no próprio objeto após
 * `finalizeEvent` ou `verifyEvent`. Para garantir que mutações posteriores em memória
 * nunca passem despercebidas, reconstruímos um objeto puro com os 7 campos do protocolo
 * antes de invocar `verifyEvent`.
 */
export function validarEvento(candidato: unknown): candidato is VerifiedEvent {
  if (!estruturaEventoValida(candidato)) {
    return false;
  }

  const copiaPura: Event = {
    id: candidato.id,
    pubkey: candidato.pubkey,
    created_at: candidato.created_at,
    kind: candidato.kind,
    tags: candidato.tags.map((tag) => [...tag]),
    content: candidato.content,
    sig: candidato.sig,
  };

  try {
    return verifyEvent(copiaPura);
  } catch {
    return false;
  }
}
