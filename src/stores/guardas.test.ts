import { describe, expect, it } from "vitest";
import { type EstadoParaGuarda, resolverTelaPermitida } from "./guardas";
import { resolverTema } from "./navegacao";

const base: EstadoParaGuarda = {
  inicializado: true,
  temConta: true,
  aprovado: true,
  pedidoEnviado: true,
  semConexao: false,
  processandoEntrada: false,
  ehAdmin: false,
  temPublicacaoAberta: true,
};

describe("guardas de rota", () => {
  it("não decide nada antes de ler a conta do aparelho", () => {
    expect(
      resolverTelaPermitida("feed", { ...base, inicializado: false, temConta: false }),
    ).toBe("feed");
  });

  it("sem conta, qualquer tela leva às boas-vindas", () => {
    for (const tela of ["feed", "conta", "pedidos", "compositor", "espera"] as const) {
      expect(resolverTelaPermitida(tela, { ...base, temConta: false })).toBe(
        "boas-vindas",
      );
    }
  });

  it("conta não aprovada só vê a espera", () => {
    const e = { ...base, aprovado: false };
    for (const tela of ["feed", "conta", "pedidos", "compositor", "publicacao"] as const) {
      expect(resolverTelaPermitida(tela, e)).toBe("espera");
    }
    expect(resolverTelaPermitida("boas-vindas", e)).toBe("espera");
    expect(resolverTelaPermitida("espera", e)).toBe("espera");
  });

  it("não tira as boas-vindas enquanto o pedido está sendo enviado", () => {
    expect(
      resolverTelaPermitida("boas-vindas", {
        ...base,
        aprovado: false,
        pedidoEnviado: false,
        processandoEntrada: true,
      }),
    ).toBe("boas-vindas");
  });

  it("sem conexão, quem compartilhou de outro app mantém o compositor", () => {
    expect(
      resolverTelaPermitida("compositor", { ...base, aprovado: false, semConexao: true }),
    ).toBe("compositor");
  });

  it("aprovado não volta para boas-vindas nem espera", () => {
    expect(resolverTelaPermitida("boas-vindas", base)).toBe("feed");
    expect(resolverTelaPermitida("espera", base)).toBe("feed");
    expect(resolverTelaPermitida("conta", base)).toBe("conta");
  });

  it("pedidos é só do administrador", () => {
    expect(resolverTelaPermitida("pedidos", base)).toBe("feed");
    expect(resolverTelaPermitida("pedidos", { ...base, ehAdmin: true })).toBe(
      "pedidos",
    );
  });

  it("publicação sem item aberto (página recarregada) volta ao feed", () => {
    expect(
      resolverTelaPermitida("publicacao", { ...base, temPublicacaoAberta: false }),
    ).toBe("feed");
  });
});

describe("tema", () => {
  it("automático segue o sistema", () => {
    expect(resolverTema("auto", true)).toBe("escuro");
    expect(resolverTema("auto", false)).toBe("claro");
  });
  it("escolha explícita vale sobre o sistema", () => {
    expect(resolverTema("claro", true)).toBe("claro");
    expect(resolverTema("escuro", false)).toBe("escuro");
  });
});
