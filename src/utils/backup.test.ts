import { describe, expect, it } from "vitest";
import {
  TAMANHO_MINIMO_SENHA,
  extrairContaSalva,
  validarSenhaNova,
} from "./backup";

describe("validação da senha de backup", () => {
  it("exige o tamanho mínimo", () => {
    const curta = "a".repeat(TAMANHO_MINIMO_SENHA - 1);
    expect(validarSenhaNova(curta, curta)).toMatch(/pelo menos 8 caracteres/);
  });

  it("exige que as duas senhas sejam iguais", () => {
    expect(validarSenhaNova("senha-longa-1", "senha-longa-2")).toMatch(
      /não são iguais/,
    );
  });

  it("aceita senha com 8+ caracteres repetida igual", () => {
    expect(validarSenhaNova("12345678", "12345678")).toBeNull();
  });
});

describe("conteúdo do arquivo da conta", () => {
  it("aceita o texto com espaços, quebra de linha e aspas ao redor", () => {
    expect(extrairContaSalva('  "ncryptsec1abc"\n')).toBe("ncryptsec1abc");
  });

  it("recusa conteúdo que não é uma conta salva", () => {
    expect(extrairContaSalva("")).toBeNull();
    expect(extrairContaSalva("nsec1abc")).toBeNull();
    expect(extrairContaSalva("ncryptsec1abc depois outra coisa")).toBeNull();
  });
});
