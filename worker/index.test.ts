import { describe, expect, it, vi } from "vitest";
import {
  CACHE_TTL_SEGUNDOS,
  extrairIdYoutubeSeguro,
  handlePreviewRequest,
  type OpcoesHandler,
  type WorkerEnv,
} from "./index";

const ENV_PADRAO: WorkerEnv = {
  ALLOWED_ORIGIN: "https://app.exemplo.com",
};

function criarCacheMemoria(): NonNullable<OpcoesHandler["cache"]> & {
  entradas: Map<string, string>;
} {
  const entradas = new Map<string, string>();
  return {
    entradas,
    async match(req) {
      const chave = typeof req === "string" ? req : req.url;
      const corpo = entradas.get(chave);
      return corpo ? new Response(corpo, { status: 200 }) : undefined;
    },
    async put(req, res) {
      const chave = typeof req === "string" ? req : req.url;
      entradas.set(chave, await res.text());
    },
  };
}

describe("worker /preview (T8 enxuta — somente YouTube oEmbed)", () => {
  it("aceita apenas URLs https de hosts fixos do YouTube com ID válido", () => {
    expect(
      extrairIdYoutubeSeguro("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12"),
    ).toBe("dQw4w9WgXcQ");
    expect(extrairIdYoutubeSeguro("https://youtu.be/dQw4w9WgXcQ?si=abc")).toBe(
      "dQw4w9WgXcQ",
    );
    expect(
      extrairIdYoutubeSeguro("https://m.youtube.com/shorts/dQw4w9WgXcQ"),
    ).toBe("dQw4w9WgXcQ");
    expect(
      extrairIdYoutubeSeguro("https://music.youtube.com/watch?v=dQw4w9WgXcQ"),
    ).toBe("dQw4w9WgXcQ");

    // Rejeições obrigatórias de segurança
    expect(
      extrairIdYoutubeSeguro("http://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    ).toBeNull();
    expect(
      extrairIdYoutubeSeguro("https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ"),
    ).toBeNull();
    expect(
      extrairIdYoutubeSeguro("https://user:pass@youtu.be/dQw4w9WgXcQ"),
    ).toBeNull();
    expect(
      extrairIdYoutubeSeguro("https://www.instagram.com/reel/Cx123456789/"),
    ).toBeNull();
    expect(extrairIdYoutubeSeguro("https://169.254.169.254/latest")).toBeNull();
    expect(extrairIdYoutubeSeguro("https://youtube.com/@canal")).toBeNull();
  });

  it("rejeita hosts fora da lista fixa com 400", async () => {
    const fetchMock = vi.fn();
    const res = await handlePreviewRequest(
      new Request(
        "https://preview.exemplo.com/preview?url=https://instagram.com/p/abc/",
        { headers: { Origin: "https://app.exemplo.com" } },
      ),
      ENV_PADRAO,
      { fetchImpl: fetchMock },
    );
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://app.exemplo.com",
    );
  });

  it("bloqueia origem CORS não autorizada com 403 e sem Access-Control-Allow-Origin", async () => {
    const res = await handlePreviewRequest(
      new Request(
        "https://preview.exemplo.com/preview?url=https://youtu.be/dQw4w9WgXcQ",
        { headers: { Origin: "https://site-malicioso.example" } },
      ),
      ENV_PADRAO,
    );
    expect(res.status).toBe(403);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("nunca libera wildcard '*' mesmo que configurado por engano", async () => {
    const res = await handlePreviewRequest(
      new Request(
        "https://preview.exemplo.com/preview?url=https://youtu.be/dQw4w9WgXcQ",
        { headers: { Origin: "https://qualquer.example" } },
      ),
      { ALLOWED_ORIGIN: "*" },
    );
    expect(res.status).toBe(403);
  });

  it("responde preflight OPTIONS com 204 para origem permitida", async () => {
    const res = await handlePreviewRequest(
      new Request("https://preview.exemplo.com/preview", {
        method: "OPTIONS",
        headers: { Origin: "https://app.exemplo.com" },
      }),
      ENV_PADRAO,
    );
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://app.exemplo.com",
    );
  });

  it("retorna título via oEmbed, grava cache de 24h por ID normalizado e reaproveita entre formatos de URL", async () => {
    const cache = criarCacheMemoria();
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ title: "  Vídeo de Teste  " }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res1 = await handlePreviewRequest(
      new Request(
        "https://preview.exemplo.com/preview?url=https://youtu.be/dQw4w9WgXcQ?si=123",
        { headers: { Origin: "https://app.exemplo.com" } },
      ),
      ENV_PADRAO,
      { fetchImpl: fetchMock, cache },
    );
    expect(res1.status).toBe(200);
    expect(res1.headers.get("Cache-Control")).toBe(
      `public, max-age=${CACHE_TTL_SEGUNDOS}`,
    );
    expect(await res1.json()).toEqual({
      title: "Vídeo de Teste",
      image: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
      site: "youtube",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Segunda chamada com youtube.com/watch?v=... deve acertar o mesmo cache
    const res2 = await handlePreviewRequest(
      new Request(
        "https://preview.exemplo.com/preview?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=99",
        { headers: { Origin: "https://app.exemplo.com" } },
      ),
      ENV_PADRAO,
      { fetchImpl: fetchMock, cache },
    );
    expect(res2.status).toBe(200);
    expect(await res2.json()).toEqual({
      title: "Vídeo de Teste",
      image: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
      site: "youtube",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("respeita timeout e degrada graciosamente sem cachear falha", async () => {
    const cache = criarCacheMemoria();
    const fetchLento = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    );

    const res = await handlePreviewRequest(
      new Request(
        "https://preview.exemplo.com/preview?url=https://youtu.be/dQw4w9WgXcQ",
        { headers: { Origin: "https://app.exemplo.com" } },
      ),
      ENV_PADRAO,
      { fetchImpl: fetchLento, cache, timeoutMs: 25 },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      title: null,
      image: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
      site: "youtube",
    });
    expect(cache.entradas.size).toBe(0);
  });

  it("devolve 404 para rotas fora de /preview e 405 para POST", async () => {
    const r404 = await handlePreviewRequest(
      new Request("https://preview.exemplo.com/outro"),
      ENV_PADRAO,
    );
    expect(r404.status).toBe(404);

    const r405 = await handlePreviewRequest(
      new Request("https://preview.exemplo.com/preview", {
        method: "POST",
      }),
      ENV_PADRAO,
    );
    expect(r405.status).toBe(405);
  });
});
