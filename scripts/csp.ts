/**
 * Política de segurança de conteúdo (SPEC §7). Módulo puro, usado pelo plugin do Vite
 * em `vite.config.ts` (somente no build de produção).
 */

export const HOST_CAPA_YOUTUBE_CSP = "https://i.ytimg.com";
export const RELAY_PADRAO = "wss://relay.exemplo.com/";

export interface OpcoesCsp {
  /** `VITE_RELAY_URL` (ws:// ou wss://). Vazio = relay padrão do app. */
  relayUrl?: string;
  /** `VITE_PREVIEW_URL` (https://). Vazio = sem Worker de prévia. */
  previewUrl?: string;
}

/** Origem (`esquema://host[:porta]`) de uma URL, ou `null` se vazia/inválida. */
export function origemDe(url: string | undefined): string | null {
  const valor = (url ?? "").trim();
  if (!valor) return null;
  try {
    const u = new URL(valor);
    if (!u.host) return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

/**
 * Política completa, sem `frame-ancestors` (a diretiva é ignorada em `<meta>`;
 * ela só vale como cabeçalho HTTP, ver `construirCspCabecalho`).
 */
export function construirCsp(opcoes: OpcoesCsp = {}): string {
  const relay = origemDe(opcoes.relayUrl || RELAY_PADRAO);
  const preview = origemDe(opcoes.previewUrl);

  const imgSrc = ["'self'", "data:", HOST_CAPA_YOUTUBE_CSP];
  if (preview) imgSrc.push(preview);

  const connectSrc = ["'self'"];
  if (relay) connectSrc.push(relay);
  if (preview) connectSrc.push(preview);

  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSrc.join(" ")}`,
    `connect-src ${connectSrc.join(" ")}`,
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
  ].join("; ");
}

/** Política para o cabeçalho HTTP (Cloudflare Pages): a do `<meta>` mais `frame-ancestors 'none'`. */
export function construirCspCabecalho(opcoes: OpcoesCsp = {}): string {
  return `${construirCsp(opcoes)}; frame-ancestors 'none'`;
}

/** Conteúdo do arquivo `_headers` do Cloudflare Pages. */
export function construirArquivoHeaders(opcoes: OpcoesCsp = {}): string {
  return [
    "/*",
    `  Content-Security-Policy: ${construirCspCabecalho(opcoes)}`,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: no-referrer",
    "",
    "/sw.js",
    "  Cache-Control: no-cache",
    "",
  ].join("\n");
}
