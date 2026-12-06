import { describe, expect, it } from "vitest";
import {
  classificarLink,
  construirTagsLink,
  decidirCartaoLink,
  ehUrlHttp,
  extrairIdYoutube,
  extrairPrimeiraUrl,
  hostsImagemPermitidos,
  imagemPermitida,
  montarTextoCompartilhado,
  montarUrlCapaYoutube,
  resolverPreview,
  resolverPreviewComLimite,
  resolverPreviewLocal,
} from "./links";

const ID = "dQw4w9WgXcQ";

describe("T7 — extração de URL", () => {
  it("extrai a primeira URL http(s) do texto", () => {
    expect(
      extrairPrimeiraUrl("olha isso https://a.com/x e também http://b.com/y"),
    ).toBe("https://a.com/x");
  });

  it("remove pontuação final colada ao link", () => {
    expect(extrairPrimeiraUrl("veja https://a.com/x.")).toBe("https://a.com/x");
    expect(extrairPrimeiraUrl("(https://a.com/x)")).toBe("https://a.com/x");
    expect(extrairPrimeiraUrl("https://a.com/x?a=1,")).toBe(
      "https://a.com/x?a=1",
    );
  });

  it("devolve null sem link e ignora esquemas não-http", () => {
    expect(extrairPrimeiraUrl("só texto")).toBeNull();
    expect(extrairPrimeiraUrl("javascript:alert(1)")).toBeNull();
    expect(extrairPrimeiraUrl("ftp://a.com/x")).toBeNull();
  });

  it("ehUrlHttp rejeita javascript:, data: e file:", () => {
    expect(ehUrlHttp("https://a.com")).toBe(true);
    expect(ehUrlHttp("http://a.com")).toBe(true);
    expect(ehUrlHttp("javascript:alert(1)")).toBe(false);
    expect(ehUrlHttp("data:text/html,<b>x</b>")).toBe(false);
    expect(ehUrlHttp("file:///etc/passwd")).toBe(false);
    expect(ehUrlHttp("não é url")).toBe(false);
  });
});

describe("T7 — YouTube", () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42s&list=PLx`,
    `https://www.youtube.com/watch?feature=share&v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}&si=abc`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc&t=10`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://m.youtube.com/shorts/${ID}?feature=share`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube.com/live/${ID}?feature=share`,
  ])("extrai o ID de %s", (url) => {
    expect(extrairIdYoutube(url)).toBe(ID);
    expect(classificarLink(url)).toMatchObject({
      tipo: "youtube",
      site: "youtube",
      idYoutube: ID,
    });
  });

  it("rejeita IDs inválidos e URLs sem vídeo", () => {
    expect(extrairIdYoutube("https://youtu.be/curto")).toBeNull();
    expect(extrairIdYoutube(`https://youtu.be/${ID}x`)).toBeNull();
    expect(extrairIdYoutube("https://www.youtube.com/watch?v=a<b>c/../d")).toBeNull();
    expect(extrairIdYoutube("https://www.youtube.com/channel/abc")).toBeNull();
    expect(extrairIdYoutube("https://www.youtube.com/watch")).toBeNull();
    expect(extrairIdYoutube(`https://evil.com/watch?v=${ID}`)).toBeNull();
    expect(extrairIdYoutube(`https://youtube.com.evil.com/watch?v=${ID}`)).toBeNull();
    expect(montarUrlCapaYoutube("x/../y")).toBeNull();
  });

  it("monta a capa hqdefault do i.ytimg.com", () => {
    expect(montarUrlCapaYoutube(ID)).toBe(
      `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`,
    );
  });
});

describe("T7 — classificação", () => {
  it("Instagram", () => {
    expect(classificarLink("https://www.instagram.com/reel/abc/")).toMatchObject(
      { tipo: "instagram", site: "instagram", dominio: "instagram.com" },
    );
  });

  it("outro domínio usa o domínio sem www como site", () => {
    expect(classificarLink("https://www.exemplo.com.br/a?b=1")).toMatchObject({
      tipo: "outro",
      site: "exemplo.com.br",
      dominio: "exemplo.com.br",
      idYoutube: null,
    });
  });

  it("não confunde domínios parecidos", () => {
    expect(classificarLink("https://notyoutube.com/watch?v=" + ID)?.tipo).toBe(
      "outro",
    );
    expect(classificarLink("https://instagram.com.evil.com/p/x")?.tipo).toBe(
      "outro",
    );
  });

  it("esquema não-http não é classificado", () => {
    expect(classificarLink("javascript:alert(1)")).toBeNull();
  });
});

describe("T7 — tags de preview (§4.2)", () => {
  it("YouTube: r, site e image; sem title quando não há título", () => {
    const url = `https://youtu.be/${ID}`;
    const tags = construirTagsLink(resolverPreviewLocal(url)!);
    expect(tags).toEqual([
      ["r", url],
      ["site", "youtube"],
      ["image", `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`],
    ]);
    expect(tags.some((t) => t[0] === "title")).toBe(false);
  });

  it("Instagram e outros: sem image", () => {
    expect(
      construirTagsLink(resolverPreviewLocal("https://instagram.com/p/abc/")!),
    ).toEqual([
      ["r", "https://instagram.com/p/abc/"],
      ["site", "instagram"],
    ]);
    expect(
      construirTagsLink(resolverPreviewLocal("https://www.exemplo.com/x")!),
    ).toEqual([
      ["r", "https://www.exemplo.com/x"],
      ["site", "exemplo.com"],
    ]);
  });

  it("title só entra quando disponível", () => {
    const tags = construirTagsLink({
      url: "https://a.com/x",
      site: "a.com",
      titulo: "  Um título ",
      imagem: null,
    });
    expect(tags).toContainEqual(["title", "Um título"]);
  });

  it("resolverPreview sem Worker configurado é local e devolve título null", async () => {
    const p = await resolverPreview(`https://youtu.be/${ID}`, { previewUrl: "" });
    expect(p?.titulo).toBeNull();
    expect(p?.imagem).toBe(`https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
  });

  it("resolverPreview (T8) consulta o Worker para YouTube e incorpora o título", async () => {
    const fetchMock = async (input: RequestInfo | URL) => {
      expect(String(input)).toBe(
        `https://preview.exemplo.dev/preview?url=${encodeURIComponent(`https://youtu.be/${ID}`)}`,
      );
      return new Response(
        JSON.stringify({
          title: "  Título do Vídeo  ",
          image: `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`,
          site: "youtube",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };
    const p = await resolverPreview(`https://youtu.be/${ID}`, {
      previewUrl: "https://preview.exemplo.dev",
      fetchImpl: fetchMock as typeof fetch,
    });
    expect(p).toEqual({
      url: `https://youtu.be/${ID}`,
      site: "youtube",
      titulo: "Título do Vídeo",
      imagem: `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`,
    });
  });

  it("resolverPreview (T8) não chama o Worker para Instagram nem outros links e cai no local em erro", async () => {
    let chamou = 0;
    const fetchMock = async () => {
      chamou++;
      return new Response("erro", { status: 500 });
    };
    const insta = await resolverPreview("https://www.instagram.com/reel/abc/", {
      previewUrl: "https://preview.exemplo.dev",
      fetchImpl: fetchMock as typeof fetch,
    });
    expect(chamou).toBe(0);
    expect(insta).toEqual({
      url: "https://www.instagram.com/reel/abc/",
      site: "instagram",
      titulo: null,
      imagem: null,
    });

    const ytErro = await resolverPreview(`https://youtu.be/${ID}`, {
      previewUrl: "https://preview.exemplo.dev",
      fetchImpl: fetchMock as typeof fetch,
    });
    expect(chamou).toBe(1);
    expect(ytErro).toEqual(resolverPreviewLocal(`https://youtu.be/${ID}`));
  });

  it("resolverPreviewComLimite não espera além do limite e cai no local", async () => {
    const url = `https://youtu.be/${ID}`;
    const lento = () => new Promise<null>(() => {});
    const inicio = Date.now();
    const p = await resolverPreviewComLimite(url, 50, lento);
    expect(Date.now() - inicio).toBeLessThan(1000);
    expect(p).toEqual(resolverPreviewLocal(url));
  });

  it("resolverPreviewComLimite cai no local se o resolvedor falhar", async () => {
    const url = "https://a.com/x";
    const p = await resolverPreviewComLimite(url, 1000, async () => {
      throw new Error("falhou");
    });
    expect(p).toEqual(resolverPreviewLocal(url));
  });
});

describe("T7 — segurança dos cartões (§7)", () => {
  const url = `https://youtu.be/${ID}`;
  const capa = `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`;

  it("aceita a capa do i.ytimg.com", () => {
    const c = decidirCartaoLink([["r", url], ["site", "youtube"], ["image", capa]]);
    expect(c).toMatchObject({ url, imagem: capa, dominio: "youtu.be" });
  });

  it("evento de outro cliente com image de host alheio não renderiza imagem", () => {
    const c = decidirCartaoLink([
      ["r", url],
      ["image", "https://evil.example/x.jpg"],
    ]);
    expect(c).not.toBeNull();
    expect(c?.imagem).toBeNull();
  });

  it.each([
    "http://i.ytimg.com/vi/x/hqdefault.jpg",
    "https://i.ytimg.com.evil.example/x.jpg",
    "https://evil.example/https://i.ytimg.com/x.jpg",
    "https://i.ytimg.com@evil.example/x.jpg",
    "https://user:pw@i.ytimg.com/x.jpg",
    "https://i.ytimg.com:8443/x.jpg",
    "https://ytimg.com/x.jpg",
    "data:image/png;base64,AAAA",
    "javascript:alert(1)",
    "",
  ])("imagemPermitida rejeita %s", (img) => {
    expect(imagemPermitida(img)).toBe(false);
  });

  it("host do Worker só é aceito quando configurado", () => {
    const img = "https://preview.exemplo.dev/img/abc.jpg";
    expect(imagemPermitida(img, hostsImagemPermitidos(""))).toBe(false);
    expect(
      imagemPermitida(img, hostsImagemPermitidos("https://preview.exemplo.dev")),
    ).toBe(true);
    expect(
      imagemPermitida(img, hostsImagemPermitidos("http://preview.exemplo.dev")),
    ).toBe(false);
  });

  it("link com esquema não-http não gera cartão", () => {
    expect(decidirCartaoLink([["r", "javascript:alert(1)"]])).toBeNull();
    expect(decidirCartaoLink([["r", "data:text/html,x"]])).toBeNull();
    expect(decidirCartaoLink([["r", "ftp://a.com/x"]])).toBeNull();
  });

  it("sem tag r não há cartão; só a primeira tag r conta", () => {
    expect(decidirCartaoLink([["site", "youtube"]])).toBeNull();
    const c = decidirCartaoLink([
      ["r", "https://a.com/1"],
      ["r", "https://b.com/2"],
    ]);
    expect(c?.url).toBe("https://a.com/1");
  });

  it("Instagram sem imagem vira cartão genérico com domínio", () => {
    const c = decidirCartaoLink([
      ["r", "https://www.instagram.com/p/abc/"],
      ["site", "instagram"],
    ]);
    expect(c).toMatchObject({ dominio: "instagram.com", imagem: null });
  });
});

describe("compartilhar de outro app (montarTextoCompartilhado)", () => {
  it("acha o link dentro de text, com palavras ao redor", () => {
    expect(
      montarTextoCompartilhado({
        text: "olha isso https://youtu.be/dQw4w9WgXcQ muito bom",
      }),
    ).toBe("olha isso muito bom\nhttps://youtu.be/dQw4w9WgXcQ");
  });

  it("acha o link só em url", () => {
    expect(
      montarTextoCompartilhado({
        title: "Um vídeo",
        url: "https://youtu.be/dQw4w9WgXcQ",
      }),
    ).toBe("Um vídeo\nhttps://youtu.be/dQw4w9WgXcQ");
  });

  it("não repete o link quando url e text trazem o mesmo", () => {
    const l = "https://youtu.be/dQw4w9WgXcQ";
    expect(montarTextoCompartilhado({ text: `veja ${l}`, url: l })).toBe(
      `veja\n${l}`,
    );
  });

  it("acha o link no title quando é o único lugar", () => {
    expect(
      montarTextoCompartilhado({ title: "https://exemplo.com/a" }),
    ).toBe("https://exemplo.com/a");
  });

  it("sem link, devolve só o texto", () => {
    expect(montarTextoCompartilhado({ text: "só uma frase" })).toBe("só uma frase");
    expect(montarTextoCompartilhado({})).toBe("");
  });
});
