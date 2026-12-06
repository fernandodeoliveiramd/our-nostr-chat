import { del, get, set } from "idb-keyval";
import {
  type Event,
  type EventTemplate,
  type VerifiedEvent,
  finalizeEvent,
  generateSecretKey,
  getPublicKey,
  verifyEvent,
} from "nostr-tools/pure";
import * as nip49 from "nostr-tools/nip49";

const CHAVE_STORAGE_IDB = "cliente-nostr:chave-secreta";
const CHAVE_PUBKEY_NIP07 = "cliente-nostr:nip07-pubkey";
const REGEX_HEX64 = /^[0-9a-f]{64}$/i;

export interface ExtensaoNip07 {
  getPublicKey: () => Promise<string>;
  signEvent: (event: EventTemplate) => Promise<Event>;
}

/**
 * Fallback em memória permitido ESTRITAMENTE em modo de teste (`MODE === "test"`).
 * No navegador de produção/desenvolvimento, a ausência de IndexedDB ou falha de
 * escrita lança erro explícito para o usuário.
 */
let memoriaFallbackTeste: Uint8Array | undefined;
let memoriaNip07Teste: string | null = null;
let forcarModoNavegadorNosTestes = false;
let promessaCriacaoEmAndamento: Promise<string> | null = null;

function obterExtensaoNip07(): ExtensaoNip07 | null {
  const candidato = (globalThis as { nostr?: unknown }).nostr;
  if (!candidato || typeof candidato !== "object") return null;
  const obj = candidato as Record<string, unknown>;
  if (
    typeof obj.getPublicKey === "function" &&
    typeof obj.signEvent === "function"
  ) {
    return obj as unknown as ExtensaoNip07;
  }
  return null;
}

/** `true` quando há uma extensão NIP-07 (`window.nostr`) disponível no navegador. */
export function temExtensaoNip07(): boolean {
  return obterExtensaoNip07() !== null;
}

function lerPubkeyNip07(): string | null {
  try {
    if (typeof localStorage !== "undefined") {
      const valor = (localStorage.getItem(CHAVE_PUBKEY_NIP07) ?? "")
        .trim()
        .toLowerCase();
      if (REGEX_HEX64.test(valor)) return valor;
    }
  } catch {
    // Segue para fallback de teste se aplicável
  }
  if (permiteFallbackEmMemoria() && memoriaNip07Teste) {
    return memoriaNip07Teste;
  }
  return null;
}

function gravarPubkeyNip07(pubkey: string): void {
  const limpa = pubkey.trim().toLowerCase();
  let gravou = false;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CHAVE_PUBKEY_NIP07, limpa);
      gravou = true;
    }
  } catch {
    // Segue para fallback de teste se aplicável
  }
  if (permiteFallbackEmMemoria()) {
    memoriaNip07Teste = limpa;
    gravou = true;
  }
  if (!gravou) {
    throw new Error(
      "Não foi possível salvar sua sessão neste navegador.",
    );
  }
}

function limparPubkeyNip07(): void {
  memoriaNip07Teste = null;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(CHAVE_PUBKEY_NIP07);
    }
  } catch {
    // Ignorado
  }
}

/** `true` quando a conta ativa no navegador está autenticada via extensão NIP-07. */
export function ehContaNip07(): boolean {
  return lerPubkeyNip07() !== null;
}

/**
 * Autentica usando a extensão NIP-07 do navegador (`window.nostr`), sem gravar
 * nenhuma chave privada no IndexedDB. Devolve a `pubkey` (hex em minúsculas).
 */
export async function entrarComNip07(): Promise<string> {
  const ext = obterExtensaoNip07();
  if (!ext) {
    throw new Error("Nenhuma extensão de assinatura encontrada neste navegador.");
  }
  const bruta = await ext.getPublicKey();
  const pubkey = typeof bruta === "string" ? bruta.trim().toLowerCase() : "";
  if (!REGEX_HEX64.test(pubkey)) {
    throw new Error("A extensão devolveu um identificador de conta inválido.");
  }
  gravarPubkeyNip07(pubkey);
  return pubkey;
}

function permiteFallbackEmMemoria(): boolean {
  if (forcarModoNavegadorNosTestes) return false;
  return import.meta.env.MODE === "test";
}

function temIndexedDB(): boolean {
  return typeof indexedDB !== "undefined";
}

/**
 * Apenas para testes unitários simularem o comportamento estrito do navegador
 * quando o IndexedDB não está disponível.
 * @internal
 */
export function definirModoEstritoNavegadorParaTeste(ativo: boolean): void {
  forcarModoNavegadorNosTestes = ativo;
}

async function solicitarArmazenamentoPersistente(): Promise<void> {
  try {
    if (
      typeof navigator !== "undefined" &&
      navigator.storage &&
      typeof navigator.storage.persist === "function"
    ) {
      await navigator.storage.persist();
    }
  } catch {
    // Ignora caso o navegador bloqueie ou não implemente storage.persist()
  }
}

async function lerChavePrivadaInterna(): Promise<Uint8Array | null> {
  if (temIndexedDB()) {
    try {
      const valor = await get<Uint8Array>(CHAVE_STORAGE_IDB);
      if (valor instanceof Uint8Array && valor.byteLength === 32) {
        return new Uint8Array(valor);
      }
      return null;
    } catch {
      throw new Error(
        "Não foi possível acessar o armazenamento deste aparelho para ler sua conta.",
      );
    }
  }

  if (permiteFallbackEmMemoria()) {
    if (
      memoriaFallbackTeste instanceof Uint8Array &&
      memoriaFallbackTeste.byteLength === 32
    ) {
      return new Uint8Array(memoriaFallbackTeste);
    }
    return null;
  }

  throw new Error(
    "Seu navegador não suporta armazenamento local seguro para criar a conta.",
  );
}

async function salvarChavePrivadaInterna(chave: Uint8Array): Promise<void> {
  if (!(chave instanceof Uint8Array) || chave.byteLength !== 32) {
    throw new Error("Chave inválida.");
  }
  const copia = new Uint8Array(chave);

  if (temIndexedDB()) {
    try {
      await set(CHAVE_STORAGE_IDB, copia);
      return;
    } catch {
      throw new Error(
        "Não foi possível salvar sua conta neste aparelho. Verifique se o armazenamento do navegador está disponível.",
      );
    }
  }

  if (permiteFallbackEmMemoria()) {
    memoriaFallbackTeste = copia;
    return;
  }

  throw new Error(
    "Não foi possível salvar sua conta neste aparelho porque o armazenamento local está desativado.",
  );
}

/**
 * Gera uma nova chave secreta em silêncio, grava no IndexedDB e devolve apenas a `pubkey` (hex).
 * Se já existir uma conta salva no aparelho, NÃO sobrescreve: devolve a `pubkey` existente.
 * Pede armazenamento persistente (`navigator.storage.persist()`) quando disponível.
 */
export async function criarConta(): Promise<string> {
  if (promessaCriacaoEmAndamento) {
    return promessaCriacaoEmAndamento;
  }

  promessaCriacaoEmAndamento = (async () => {
    const chaveExistente = await lerChavePrivadaInterna();
    if (chaveExistente) {
      await solicitarArmazenamentoPersistente();
      return getPublicKey(chaveExistente);
    }

    const novaChaveSecreta = generateSecretKey();
    await salvarChavePrivadaInterna(novaChaveSecreta);
    limparPubkeyNip07();
    await solicitarArmazenamentoPersistente();
    return getPublicKey(novaChaveSecreta);
  })();

  try {
    return await promessaCriacaoEmAndamento;
  } finally {
    promessaCriacaoEmAndamento = null;
  }
}

/**
 * Retorna a `pubkey` (hex) correspondente à conta ativa (NIP-07 ou IndexedDB),
 * ou `null` se não houver conta local.
 */
export async function obterPubkey(): Promise<string | null> {
  const pubkeyNip07 = lerPubkeyNip07();
  if (pubkeyNip07) return pubkeyNip07;
  const chaveSecreta = await lerChavePrivadaInterna();
  if (!chaveSecreta) return null;
  return getPublicKey(chaveSecreta);
}

/**
 * Verifica se já existe uma conta ativa (NIP-07 ou armazenada localmente).
 */
export async function possuiConta(): Promise<boolean> {
  if (lerPubkeyNip07()) return true;
  const chaveSecreta = await lerChavePrivadaInterna();
  return chaveSecreta !== null;
}

/**
 * Remove a conta armazenada localmente do IndexedDB e encerra eventual sessão NIP-07.
 */
export async function limparConta(): Promise<void> {
  const eraNip07 = lerPubkeyNip07() !== null;
  limparPubkeyNip07();

  if (temIndexedDB()) {
    try {
      await del(CHAVE_STORAGE_IDB);
      return;
    } catch {
      if (eraNip07) return;
      throw new Error("Não foi possível remover a conta deste aparelho.");
    }
  }

  if (eraNip07) return;

  if (permiteFallbackEmMemoria()) {
    memoriaFallbackTeste = undefined;
    return;
  }

  throw new Error("Armazenamento local indisponível neste navegador.");
}

/**
 * Exporta a conta criptografada com senha no formato `ncryptsec` (NIP-49),
 * sem expor a chave privada em texto aberto fora de `src/nostr`.
 */
export async function exportarContaCriptografada(
  senha: string,
): Promise<string> {
  if (ehContaNip07()) {
    throw new Error(
      "Esta conta usa extensão do navegador e não precisa de arquivo de backup.",
    );
  }
  if (!senha) {
    throw new Error("Informe uma senha para proteger sua conta.");
  }
  const chaveSecreta = await lerChavePrivadaInterna();
  if (!chaveSecreta) {
    throw new Error("Nenhuma conta encontrada neste aparelho.");
  }
  return nip49.encrypt(chaveSecreta, senha);
}

export interface OpcoesRestaurarConta {
  substituirExistente?: boolean;
}

/**
 * Restaura uma conta a partir de um `ncryptsec` (NIP-49) e da senha,
 * grava no IndexedDB e devolve apenas a `pubkey` (hex).
 *
 * Se já houver uma conta neste aparelho, exige `opcoes.substituirExistente === true`
 * para impedir substituição acidental.
 */
export async function restaurarContaCriptografada(
  ncryptsec: string,
  senha: string,
  opcoes?: OpcoesRestaurarConta,
): Promise<string> {
  if (!ncryptsec || !senha) {
    throw new Error("Arquivo de conta e senha são obrigatórios.");
  }

  const chaveExistente = await lerChavePrivadaInterna();
  if (chaveExistente && !opcoes?.substituirExistente) {
    throw new Error(
      "Já existe uma conta salva neste aparelho. Confirme a substituição antes de restaurar outra conta.",
    );
  }

  const chaveSecreta = nip49.decrypt(ncryptsec.trim(), senha);
  await salvarChavePrivadaInterna(chaveSecreta);
  limparPubkeyNip07();
  await solicitarArmazenamentoPersistente();
  return getPublicKey(chaveSecreta);
}

/**
 * Uso exclusivo interno em `src/nostr`: assina um template de evento usando a
 * extensão NIP-07 (quando ativa) ou a chave privada guardada no IndexedDB,
 * sem jamais expor a chave privada.
 * @internal
 */
export async function assinarComChaveLocalInterna(
  template: EventTemplate,
): Promise<VerifiedEvent> {
  const pubkeyNip07 = lerPubkeyNip07();
  if (pubkeyNip07) {
    const ext = obterExtensaoNip07();
    if (!ext) {
      throw new Error(
        "Extensão de assinatura não encontrada neste navegador.",
      );
    }
    const assinado = await ext.signEvent(template);
    if (
      !assinado ||
      typeof assinado.pubkey !== "string" ||
      assinado.pubkey.toLowerCase() !== pubkeyNip07 ||
      !verifyEvent({
        id: assinado.id,
        pubkey: assinado.pubkey,
        created_at: assinado.created_at,
        kind: assinado.kind,
        tags: assinado.tags.map((t) => [...t]),
        content: assinado.content,
        sig: assinado.sig,
      })
    ) {
      throw new Error("A assinatura devolvida pela extensão é inválida.");
    }
    return assinado as VerifiedEvent;
  }

  const chaveSecreta = await lerChavePrivadaInterna();
  if (!chaveSecreta) {
    throw new Error("Conta não inicializada.");
  }
  return finalizeEvent(template, chaveSecreta);
}
