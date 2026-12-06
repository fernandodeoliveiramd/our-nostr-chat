/**
 * Links em publicações (SPEC §4.2, §6, §7). Módulo puro, sem React.
 */
import { CONFIG } from "../config";

export type TipoLink = "youtube" | "instagram" | "outro";

export interface InfoLink {
  url: string;
  tipo: TipoLink;
  /** Valor da tag `site`: `"youtube"`, `"instagram"` ou o domínio. */
  site: string;
  /** Domínio de exibição (sem `www.`). */
  dominio: string;
  /** ID do vídeo, somente para YouTube com ID válido. */
  idYoutube: string | null;
}

export interface PreviewLink {
  url: string;
  site: string;
  titulo: string | null;
  imagem: string | null;
}

export interface CartaoLink {
  url: string;
  dominio: string;
  titulo: string | null;
  /** URL da capa, já validada contra a lista de hosts permitidos; `null` = cartão genérico. */
  imagem: string | null;
}

export const HOST_CAPA_YOUTUBE = "i.ytimg.com";
export const LIMITE_PREVIEW_MS = 3000;

const REGEX_URL = /https?:\/\/[^\s<>"'`]+/gi;
const REGEX_ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;
const HOSTS_YOUTUBE = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
]);
const HOSTS_INSTAGRAM = new Set(["instagram.com", "www.instagram.com"]);

/** Aceita somente `http:` e `https:` (rejeita `javascript:`, `data:`, etc.). */
export function ehUrlHttp(valor: string): boolean {
  try {
    const u = new URL(valor);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/** Extrai a primeira URL http(s) válida do texto, sem pontuação final colada. */
export function extrairPrimeiraUrl(texto: string): string | null {
  for (const bruto of texto.matchAll(REGEX_URL)) {
    let candidato = bruto[0];
    // Pontuação de frase colada ao link; ")" só é removido se não houver "(" no link
    for (;;) {
      const ultimo = candidato[candidato.length - 1];
      if (/[.,;:!?'"\]}]/.test(ultimo)) {
        candidato = candidato.slice(0, -1);
      } else if (ultimo === ")" && !candidato.includes("(")) {
        candidato = candidato.slice(0, -1);
      } else {
        break;
      }
    }
    if (ehUrlHttp(candidato)) return candidato;
  }
  return null;
}

/** Valida estritamente o ID de vídeo do YouTube (`[A-Za-z0-9_-]{11}`). */
export function ehIdYoutubeValido(id: string | null | undefined): id is string {
  return typeof id === "string" && REGEX_ID_YOUTUBE.test(id);
}

/**
 * Extrai o ID do vídeo de `youtube.com/watch?v=`, `youtu.be/`, `/shorts/`, `/embed/` e `/live/`
 * (inclusive `m.` e `music.`), ignorando parâmetros extras. Devolve `null` se não houver ID válido.
 */
export function extrairIdYoutube(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const host = u.hostname.toLowerCase();
  if (!HOSTS_YOUTUBE.has(host)) return null;

  const partes = u.pathname.split("/").filter(Boolean);
  let candidato: string | null = null;

  if (host === "youtu.be" || host === "www.youtu.be") {
    candidato = partes[0] ?? null;
  } else if (partes[0] === "watch") {
    candidato = u.searchParams.get("v");
  } else if (["shorts", "embed", "live"].includes(partes[0] ?? "")) {
    candidato = partes[1] ?? null;
  }
  return ehIdYoutubeValido(candidato) ? candidato : null;
}

/** `https://i.ytimg.com/vi/<ID>/hqdefault.jpg`, ou `null` se o ID for inválido. */
export function montarUrlCapaYoutube(id: string): string | null {
  return ehIdYoutubeValido(id)
    ? `https://${HOST_CAPA_YOUTUBE}/vi/${id}/hqdefault.jpg`
    : null;
}

function dominioDe(host: string): string {
  return host.toLowerCase().replace(/^www\./, "");
}

/** Classifica a URL (YouTube, Instagram ou outro domínio). Devolve `null` se não for http(s). */
export function classificarLink(url: string): InfoLink | null {
  if (!ehUrlHttp(url)) return null;
  const host = new URL(url).hostname.toLowerCase();
  if (HOSTS_YOUTUBE.has(host)) {
    return {
      url,
      tipo: "youtube",
      site: "youtube",
      dominio: dominioDe(host),
      idYoutube: extrairIdYoutube(url),
    };
  }
  if (HOSTS_INSTAGRAM.has(host)) {
    return {
      url,
      tipo: "instagram",
      site: "instagram",
      dominio: dominioDe(host),
      idYoutube: null,
    };
  }
  const dominio = dominioDe(host);
  return { url, tipo: "outro", site: dominio, dominio, idYoutube: null };
}

/** Prévia resolvida localmente, sem rede: capa do YouTube montada no cliente. */
export function resolverPreviewLocal(url: string): PreviewLink | null {
  const info = classificarLink(url);
  if (!info) return null;
  return {
    url,
    site: info.site,
    titulo: null,
    imagem: info.idYoutube ? montarUrlCapaYoutube(info.idYoutube) : null,
  };
}

export interface OpcoesResolverPreview {
  previewUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Resolve a prévia de um link:
 * - Para vídeos do YouTube (com ID válido) quando `previewUrl` está configurado,
 *   consulta o Worker `GET /preview?url=...` para obter o título via oEmbed.
 * - Instagram e demais links ficam locais (cartão genérico).
 * - Em qualquer falha ou tempo esgotado, devolve o resultado local sem travar a publicação.
 */
export async function resolverPreview(
  url: string,
  opcoes: OpcoesResolverPreview = {},
): Promise<PreviewLink | null> {
  const local = resolverPreviewLocal(url);
  if (!local) return null;

  const info = classificarLink(url);
  if (!info || info.tipo !== "youtube" || !info.idYoutube) {
    return local;
  }

  const baseBruta = (opcoes.previewUrl ?? CONFIG.previewUrl).trim();
  if (!baseBruta) return local;

  let endpoint: string;
  try {
    const base = new URL(baseBruta);
    if (base.protocol !== "https:" && base.protocol !== "http:") return local;
    const urlYoutubeHttps = url.startsWith("http://")
      ? `https://${url.slice("http://".length)}`
      : url;
    endpoint = `${base.origin}/preview?url=${encodeURIComponent(urlYoutubeHttps)}`;
  } catch {
    return local;
  }

  const fetchImpl = opcoes.fetchImpl ?? (typeof fetch === "function" ? fetch : null);
  if (!fetchImpl) return local;

  const controller = new AbortController();
  const limite = opcoes.timeoutMs ?? LIMITE_PREVIEW_MS;
  const timer = setTimeout(() => controller.abort(), limite);

  try {
    const resposta = await fetchImpl(endpoint, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!resposta.ok) return local;
    const dados = (await resposta.json()) as {
      title?: unknown;
      image?: unknown;
    };
    const titulo =
      typeof dados.title === "string" && dados.title.trim()
        ? dados.title.trim().slice(0, 300)
        : null;
    const imagemRemota =
      typeof dados.image === "string" &&
      imagemPermitida(dados.image, hostsImagemPermitidos(baseBruta))
        ? dados.image
        : local.imagem;
    return {
      ...local,
      titulo,
      imagem: imagemRemota,
    };
  } catch {
    return local;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolve a prévia sem nunca esperar mais que `limiteMs` (SPEC §5.2). Se o resolvedor
 * demorar ou falhar, devolve a prévia local (cartão genérico / capa do YouTube).
 */
export async function resolverPreviewComLimite(
  url: string,
  limiteMs: number = LIMITE_PREVIEW_MS,
  resolver: (url: string) => Promise<PreviewLink | null> = resolverPreview,
): Promise<PreviewLink | null> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<PreviewLink | null>((resolve) => {
    temporizador = setTimeout(() => resolve(resolverPreviewLocal(url)), limiteMs);
  });
  try {
    const resultado = await Promise.race([
      resolver(url).catch(() => resolverPreviewLocal(url)),
      limite,
    ]);
    return resultado;
  } finally {
    clearTimeout(temporizador);
  }
}

/** Tags do §4.2: `r`, `title` (se houver), `image` (se houver) e `site`. */
export function construirTagsLink(preview: PreviewLink): string[][] {
  const tags: string[][] = [["r", preview.url]];
  const titulo = preview.titulo?.trim();
  if (titulo) tags.push(["title", titulo]);
  tags.push(["site", preview.site]);
  if (preview.imagem) tags.push(["image", preview.imagem]);
  return tags;
}

/** Hosts de imagem aceitos: YouTube e, se configurado, o host do Worker. */
export function hostsImagemPermitidos(previewUrl?: string): string[] {
  const hosts = [HOST_CAPA_YOUTUBE];
  if (previewUrl) {
    try {
      const u = new URL(previewUrl);
      if (u.protocol === "https:") hosts.push(u.hostname.toLowerCase());
    } catch {
      // URL do Worker inválida: ignora
    }
  }
  return hosts;
}

/** Decisão de segurança (§7): `https`, sem porta/credenciais e host exatamente permitido. */
export function imagemPermitida(
  imagem: string | null | undefined,
  hostsPermitidos: readonly string[] = [HOST_CAPA_YOUTUBE],
): boolean {
  if (!imagem) return false;
  try {
    const u = new URL(imagem);
    return (
      u.protocol === "https:" &&
      u.port === "" &&
      u.username === "" &&
      u.password === "" &&
      hostsPermitidos.includes(u.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

function valorTag(tags: string[][], nome: string): string | null {
  const tag = tags.find((t) => t[0] === nome && typeof t[1] === "string");
  return tag ? tag[1] : null;
}

/**
 * Decide o cartão de link a partir das TAGS do evento (leitores nunca buscam prévia).
 * Usa só a primeira tag `r`; URL não-http(s) = sem cartão; imagem fora da lista = cartão genérico.
 */
export function decidirCartaoLink(
  tags: string[][],
  hostsPermitidos: readonly string[] = [HOST_CAPA_YOUTUBE],
): CartaoLink | null {
  const url = valorTag(tags, "r")?.trim();
  if (!url || !ehUrlHttp(url)) return null;
  const info = classificarLink(url);
  if (!info) return null;

  const imagemTag = valorTag(tags, "image")?.trim() ?? null;
  const titulo = valorTag(tags, "title")?.trim().slice(0, 300) || null;
  return {
    url,
    dominio: info.dominio,
    titulo,
    imagem: imagemPermitida(imagemTag, hostsPermitidos) ? imagemTag : null,
  };
}

/**
 * Compartilhar de outro app (SPEC §5.3): muitos apps mandam o link dentro de `text`.
 * Procura a primeira URL http(s) em `url`, `text` e `title` (nessa ordem) e monta o texto
 * do compositor: o que sobra dos campos (sem repetir) e, por último, o link.
 */
export function montarTextoCompartilhado(campos: {
  title?: string | null;
  text?: string | null;
  url?: string | null;
}): string {
  const title = (campos.title ?? "").trim();
  const text = (campos.text ?? "").trim();
  const url = (campos.url ?? "").trim();

  const link =
    extrairPrimeiraUrl(url) ??
    extrairPrimeiraUrl(text) ??
    extrairPrimeiraUrl(title);

  const partes: string[] = [];
  for (const campo of [title, text, url]) {
    const resto = (link ? campo.split(link).join(" ") : campo)
      .replace(/[ \t]+/g, " ")
      .replace(/[ \t]*\n[ \t]*/g, "\n")
      .trim();
    if (resto && !partes.includes(resto)) partes.push(resto);
  }
  // Remove partes que apenas repetem outra (ex.: título igual ao início do texto)
  const unicas = partes.filter(
    (p, i) =>
      !partes.some((o, j) => j !== i && o.length > p.length && o.includes(p)),
  );
  if (link) unicas.push(link);
  return unicas.join("\n").trim();
}
