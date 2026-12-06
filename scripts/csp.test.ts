import { describe, expect, it } from "vitest";
import {
  construirArquivoHeaders,
  construirCsp,
  construirCspCabecalho,
  origemDe,
} from "./csp";

function diretiva(csp: string, nome: string): string {
  const achada = csp.split("; ").find((d) => d.startsWith(`${nome} `));
  return achada ?? "";
}

describe("CSP", () => {
  it("deriva a origem do relay de wss://host/", () => {
    const csp = construirCsp({ relayUrl: "wss://chat.exemplo.me/" });
    expect(diretiva(csp, "connect-src")).toBe(
      "connect-src 'self' wss://chat.exemplo.me",
    );
  });

  it("deriva a origem do relay de ws://127.0.0.1:8080/ mantendo a porta", () => {
    const csp = construirCsp({ relayUrl: "ws://127.0.0.1:8080/" });
    expect(diretiva(csp, "connect-src")).toBe(
      "connect-src 'self' ws://127.0.0.1:8080",
    );
  });

  it("sem VITE_PREVIEW_URL não inclui origem de prévia", () => {
    const csp = construirCsp({ relayUrl: "wss://r.exemplo.me/" });
    expect(diretiva(csp, "img-src")).toBe(
      "img-src 'self' data: https://i.ytimg.com",
    );
    expect(csp).not.toContain("preview");
  });

  it("com VITE_PREVIEW_URL inclui a origem em img-src e connect-src", () => {
    const csp = construirCsp({
      relayUrl: "wss://r.exemplo.me/",
      previewUrl: "https://preview.exemplo.me/caminho",
    });
    expect(diretiva(csp, "img-src")).toContain("https://preview.exemplo.me");
    expect(diretiva(csp, "connect-src")).toBe(
      "connect-src 'self' wss://r.exemplo.me https://preview.exemplo.me",
    );
  });

  it("URLs inválidas são ignoradas e o relay vazio usa o padrão", () => {
    expect(origemDe("não é url")).toBeNull();
    const csp = construirCsp({ previewUrl: "???" });
    expect(diretiva(csp, "connect-src")).toContain("wss://relay.exemplo.com");
    expect(csp).not.toContain("???");
  });

  it("traz as diretivas fixas e nunca script inline", () => {
    const csp = construirCsp();
    expect(diretiva(csp, "script-src")).toBe("script-src 'self'");
    for (const d of [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "worker-src 'self'",
      "manifest-src 'self'",
      "font-src 'self'",
    ]) {
      expect(csp).toContain(d);
    }
    expect(csp).not.toContain("frame-ancestors");
  });

  it("cabeçalho e _headers acrescentam frame-ancestors e os demais cabeçalhos", () => {
    expect(construirCspCabecalho()).toMatch(/; frame-ancestors 'none'$/);
    const arquivo = construirArquivoHeaders({ relayUrl: "wss://r.exemplo.me/" });
    expect(arquivo).toContain("X-Content-Type-Options: nosniff");
    expect(arquivo).toContain("Referrer-Policy: no-referrer");
    expect(arquivo).toContain("wss://r.exemplo.me");
  });
});
