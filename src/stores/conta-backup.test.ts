import { beforeEach, describe, expect, it } from "vitest";
import {
  criarConta,
  exportarContaCriptografada,
  limparConta,
  obterPubkey,
} from "../nostr";
import { ERRO_ARQUIVO_INVALIDO, ERRO_SENHA_INCORRETA } from "../utils/backup";
import { useContaStore } from "./conta";

describe("restaurar conta (UI de Já tenho conta)", () => {
  beforeEach(async () => {
    await limparConta();
    useContaStore.getState().resetarParaTeste();
  });

  it("senha errada devolve a mensagem amigável e não troca a conta", async () => {
    const pubkey = await criarConta();
    const arquivo = await exportarContaCriptografada("senha-correta-1");

    const r = await useContaStore
      .getState()
      .restaurarConta(arquivo, "senha-errada-9", true);

    expect(r).toEqual({ ok: false, motivo: "erro", mensagem: ERRO_SENHA_INCORRETA });
    expect(await obterPubkey()).toBe(pubkey);
  });

  it("arquivo inválido devolve mensagem clara, sem exceção", async () => {
    const r = await useContaStore
      .getState()
      .restaurarConta("isto não é uma conta", "qualquer-senha");
    expect(r).toEqual({ ok: false, motivo: "erro", mensagem: ERRO_ARQUIVO_INVALIDO });
  });

  it("ncryptsec corrompido com senha certa também não vaza exceção bruta", async () => {
    await criarConta();
    const arquivo = await exportarContaCriptografada("senha-correta-1");
    const corrompido = arquivo.slice(0, -4) + "qqqq";
    const r = await useContaStore
      .getState()
      .restaurarConta(corrompido, "senha-correta-1", true);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.mensagem).toBe(ERRO_SENHA_INCORRETA);
  });

  it("sem confirmação não substitui a conta que já existe", async () => {
    const pubkeyA = await criarConta();
    const arquivoA = await exportarContaCriptografada("senha-conta-a");
    await limparConta();
    const pubkeyB = await criarConta();
    expect(pubkeyB).not.toBe(pubkeyA);

    const r = await useContaStore
      .getState()
      .restaurarConta(arquivoA, "senha-conta-a");

    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toBe("confirmacao");
    expect(await obterPubkey()).toBe(pubkeyB);
  });

  it("sair sem ter salvado a conta é recusado e mantém a conta", async () => {
    const pubkey = await criarConta();
    const mensagem = await useContaStore.getState().sair();
    expect(mensagem).toMatch(/Salve sua conta/);
    expect(await obterPubkey()).toBe(pubkey);
  });
});
