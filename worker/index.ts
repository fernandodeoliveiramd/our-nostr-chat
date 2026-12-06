/**
 * Cloudflare Worker — Prévia de links do Dunas Chat (T8 enxuta: somente YouTube oEmbed).
 *
 * Regras de segurança:
 * - Aceita apenas GET /preview?url=<url> (e OPTIONS para preflight).
 * - Aceita somente https:// sem porta/credenciais e somente hosts fixos do YouTube com ID de vídeo válido.
 * - Qualquer outro host/esquema devolve 400 (impede uso como proxy aberto).
 * - CORS restrito estritamente às origens configuradas em ALLOWED_ORIGIN (sem wildcard '*').
 * - Timeout de 2,5 s no upstream e cache de 24 h por ID de vídeo normalizado.
 */

export interface WorkerEnv {
  /** Origem (ou lista separada por vírgula) autorizada para CORS, ex.: "https://app.exemplo.com". */
  ALLOWED_ORIGIN?: string;
}

export interface PreviewResponse {
  title: string | null;
  image: string | null;
  site: "youtube";
}

export interface OpcoesHandler {
  fetchImpl?: typeof fetch;
  cache?: {
    match(request: Request | string): Promise<Response | undefined>;
    put(request: Request | string, response: Response): Promise<void>;
  };
  timeoutMs?: number;
}

export const TIMEOUT_UPSTREAM_MS = 2500;
export const CACHE_TTL_SEGUNDOS = 86_400; // 24 h
const MAX_TITULO = 300;
const REGEX_ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;
const HOSTS_YOUTUBE = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
]);

/** Extrai o ID de vídeo de URLs https:// do YouTube; retorna null para qualquer outra URL. */
export function extrairIdYoutubeSeguro(rawUrl: string): string | null {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  if (u.port !== "" || u.username !== "" || u.password !== "") return null;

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
  return candidato && REGEX_ID_YOUTUBE.test(candidato) ? candidato : null;
}

function origensPermitidas(env: WorkerEnv): Set<string> {
  const bruto = (env.ALLOWED_ORIGIN ?? "").trim();
  if (!bruto) return new Set();
  const conjunto = new Set<string>();
  for (const item of bruto.split(",")) {
    const limpo = item.trim();
    if (!limpo || limpo === "*") continue;
    try {
      const u = new URL(limpo);
      if (u.protocol === "https:" || u.protocol === "http:") {
        conjunto.add(`${u.protocol}//${u.host}`);
      }
    } catch {
      // Ignora origem malformada na config
    }
  }
  return conjunto;
}

function resolverOrigemCors(
  request: Request,
  env: WorkerEnv,
): { permitida: boolean; originHeader: string | null } {
  const origin = request.headers.get("Origin");
  if (!origin) {
    // Requisições sem Origin (ex.: health check / curl) são permitidas sem header CORS
    return { permitida: true, originHeader: null };
  }
  const permitidas = origensPermitidas(env);
  if (permitidas.has(origin)) {
    return { permitida: true, originHeader: origin };
  }
  return { permitida: false, originHeader: null };
}

function cabecalhosBase(
  originHeader: string | null,
  cacheControl = "no-store",
): Headers {
  const h = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    Vary: "Origin",
  });
  if (originHeader) {
    h.set("Access-Control-Allow-Origin", originHeader);
    h.set("Access-Control-Allow-Methods", "GET, OPTIONS");
    h.set("Access-Control-Max-Age", "86400");
  }
  return h;
}

function respostaJson(
  corpo: unknown,
  status: number,
  originHeader: string | null,
  cacheControl = "no-store",
): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: cabecalhosBase(originHeader, cacheControl),
  });
}

async function buscarTituloYoutubeOEmbed(
  idVideo: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<string | null> {
  const urlCanon = `https://www.youtube.com/watch?v=${idVideo}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(urlCanon)}&format=json`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(oembedUrl, {
      method: "GET",
      // Cloudflare Workers (workerd) aceita apenas "manual" ou "follow" (rejeita "error").
      // Com "manual", qualquer 3xx resulta em res.ok === false e não é seguido.
      redirect: "manual",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "DunasChatPreview/1.0",
      },
    });
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") ?? "").toLowerCase();
    if (!ct.includes("json")) return null;

    const dados = (await res.json()) as { title?: unknown };
    if (typeof dados.title !== "string") return null;
    const titulo = dados.title.trim().slice(0, MAX_TITULO);
    return titulo || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function obterCachePadrao(): OpcoesHandler["cache"] | undefined {
  const g = globalThis as unknown as {
    caches?: { default?: OpcoesHandler["cache"] };
  };
  return g.caches?.default;
}

export async function handlePreviewRequest(
  request: Request,
  env: WorkerEnv,
  opcoes: OpcoesHandler = {},
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname !== "/preview") {
    return respostaJson({ error: "Não encontrado" }, 404, null);
  }

  const cors = resolverOrigemCors(request, env);
  if (!cors.permitida) {
    return respostaJson({ error: "Origem não autorizada" }, 403, null);
  }

  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: cabecalhosBase(cors.originHeader, "no-store"),
    });
  }

  if (request.method !== "GET") {
    return respostaJson({ error: "Método não permitido" }, 405, cors.originHeader);
  }

  const alvo = (url.searchParams.get("url") ?? "").trim();
  const idVideo = extrairIdYoutubeSeguro(alvo);
  if (!idVideo) {
    return respostaJson(
      { error: "URL inválida ou host não permitido" },
      400,
      cors.originHeader,
    );
  }

  const cache = opcoes.cache ?? obterCachePadrao();
  const cacheKey = new Request(`https://preview.internal/youtube/${idVideo}`, {
    method: "GET",
  });

  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const body = await cached.text();
        return new Response(body, {
          status: 200,
          headers: cabecalhosBase(
            cors.originHeader,
            `public, max-age=${CACHE_TTL_SEGUNDOS}`,
          ),
        });
      }
    } catch {
      // Falha de cache não impede busca direta
    }
  }

  const fetchImpl = opcoes.fetchImpl ?? fetch;
  const timeoutMs = opcoes.timeoutMs ?? TIMEOUT_UPSTREAM_MS;
  const titulo = await buscarTituloYoutubeOEmbed(idVideo, fetchImpl, timeoutMs);

  const payload: PreviewResponse = {
    title: titulo,
    image: `https://i.ytimg.com/vi/${idVideo}/hqdefault.jpg`,
    site: "youtube",
  };

  const cacheControl = titulo
    ? `public, max-age=${CACHE_TTL_SEGUNDOS}`
    : "no-store";

  if (cache && titulo) {
    try {
      await cache.put(
        cacheKey,
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": `public, max-age=${CACHE_TTL_SEGUNDOS}`,
          },
        }),
      );
    } catch {
      // Ignora erro ao gravar no cache
    }
  }

  return respostaJson(payload, 200, cors.originHeader, cacheControl);
}

export default {
  fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handlePreviewRequest(request, env);
  },
};
