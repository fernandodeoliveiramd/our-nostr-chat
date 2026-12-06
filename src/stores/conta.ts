import { create } from "zustand";
import { CONFIG } from "../config";
import {
  ErroSemConexao,
  buscarNomePerfil,
  criarConta,
  ehContaNip07,
  entrarComNip07,
  exportarContaCriptografada,
  limparConta,
  obterPubkey,
  possuiConta,
  restaurarContaCriptografada,
  publicarPedidoEntrada,
  publicarPerfil,
  verificarMembroAprovado,
} from "../nostr";
import {
  ERRO_ARQUIVO_INVALIDO,
  ERRO_SENHA_INCORRETA,
  baixarArquivoConta,
  extrairContaSalva,
  validarSenhaNova,
} from "../utils/backup";
import { useFeedStore } from "./feed";
import { useInteracoesStore } from "./interacoes";
import { useNavegacaoStore } from "./navegacao";

const CHAVE_NOME_LOCAL = "cliente-nostr:nome";
const CHAVE_PEDIDO_ENVIADO = "cliente-nostr:pedido-enviado";
const CHAVE_CONTA_SALVA = "cliente-nostr:conta-salva";
const CHAVE_APROVADO = "cliente-nostr:aprovado";

export type ResultadoRestauracao =
  | { ok: true }
  | { ok: false; motivo: "confirmacao" | "erro"; mensagem: string };

export function extrairConviteDaHash(hash?: string): string | null {
  const origem =
    hash !== undefined
      ? hash
      : typeof window !== "undefined"
        ? window.location.hash
        : "";
  const limpo = origem.replace(/^#\/?/, "");
  if (!limpo) return null;

  const params = new URLSearchParams(limpo);
  const convite = params.get("convite")?.trim();
  return convite ? convite : null;
}

function lerStorageSeguro(chave: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function removerStorageSeguro(chave: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(chave);
  } catch {
    // Ignorado quando localStorage não está disponível
  }
}

function gravarStorageSeguro(chave: string, valor: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(chave, valor);
  } catch {
    // Ignorado quando localStorage não está disponível
  }
}

/**
 * Compartilhar de outro app sem estar aprovado: segue o fluxo normal de entrada e o
 * conteúdo é descartado (limitação registrada em PENDENCIAS.md). Sem conexão, mantém o
 * compositor para quem já tem conta.
 */
function descartarCompartilhadoSePrecisar(
  aprovado: boolean,
  semConexao: boolean,
  temConta: boolean,
): void {
  const nav = useNavegacaoStore.getState();
  if (nav.telaAtual !== "compositor" || aprovado) return;
  if (temConta && semConexao) return;
  nav.limparTextoCompartilhado();
  nav.irPara(
    temConta && useContaStore.getState().pedidoEnviado
      ? "espera"
      : "boas-vindas",
  );
}

export function ehContaAdmin(pubkey: string | null | undefined): boolean {
  if (!pubkey || !CONFIG.adminPubkey) return false;
  return pubkey.trim().toLowerCase() === CONFIG.adminPubkey.trim().toLowerCase();
}

interface EstadoConta {
  pubkey: string | null;
  nome: string;
  convite: string | null;
  nomeAdmin: string;
  pedidoEnviado: boolean;
  aprovado: boolean;
  processandoEntrada: boolean;
  erroEntrada: string | null;
  inicializado: boolean;
  semConexao: boolean;
  /** Já baixou o arquivo da conta neste aparelho (só o aviso; nunca guarda senha nem arquivo). */
  contaSalva: boolean;
  /** Conta autenticada via extensão NIP-07 no desktop (chave privada não fica no IndexedDB). */
  usandoExtensao: boolean;
  definirNome: (nome: string) => void;
  sincronizarConviteUrl: () => void;
  carregarNomeAdmin: () => Promise<string>;
  inicializar: () => Promise<void>;
  entrar: (nomeInformado?: string) => Promise<boolean>;
  entrarComExtensao: () => Promise<boolean>;
  atualizarNome: (novoNome: string) => Promise<string | null>;
  checarAprovacao: () => Promise<boolean>;
  salvarConta: (senha: string, confirmacao: string) => Promise<string | null>;
  restaurarConta: (
    conteudo: string,
    senha: string,
    substituirExistente?: boolean,
  ) => Promise<ResultadoRestauracao>;
  sair: () => Promise<string | null>;
  resetarParaTeste: () => void;
}

export const useContaStore = create<EstadoConta>((set, get) => ({
  pubkey: null,
  nome: lerStorageSeguro(CHAVE_NOME_LOCAL) ?? "",
  convite: extrairConviteDaHash(),
  nomeAdmin: "o administrador",
  pedidoEnviado: lerStorageSeguro(CHAVE_PEDIDO_ENVIADO) === "1",
  // Lembra a aprovação neste aparelho: sem conexão, quem já é do grupo não volta para a espera
  aprovado: lerStorageSeguro(CHAVE_APROVADO) === "1",
  processandoEntrada: false,
  erroEntrada: null,
  inicializado: false,
  semConexao: false,
  contaSalva: lerStorageSeguro(CHAVE_CONTA_SALVA) === "1",
  usandoExtensao: ehContaNip07(),

  definirNome: (nome) => set({ nome, erroEntrada: null }),

  sincronizarConviteUrl: () => {
    set({ convite: extrairConviteDaHash() });
  },

  carregarNomeAdmin: async () => {
    const adminPubkey = CONFIG.adminPubkey.trim();
    if (!adminPubkey) return get().nomeAdmin;
    try {
      const nome = await buscarNomePerfil(adminPubkey);
      if (nome) {
        set({ nomeAdmin: nome });
        return nome;
      }
    } catch {
      // Mantém fallback se o relay estiver inacessível no momento
    }
    return get().nomeAdmin;
  },

  inicializar: async () => {
    const conviteAtual = extrairConviteDaHash();
    set({ convite: conviteAtual });

    void get().carregarNomeAdmin();

    try {
      const pubkey = await obterPubkey();
      const usandoExtensao = ehContaNip07();
      set({
        pubkey,
        usandoExtensao,
        ...(usandoExtensao ? { contaSalva: true } : {}),
        inicializado: true,
      });

      if (!pubkey) descartarCompartilhadoSePrecisar(false, false, false);
      if (pubkey) {
        const aprovado = await get().checarAprovacao();
        descartarCompartilhadoSePrecisar(aprovado, get().semConexao, true);
        if (!aprovado && get().pedidoEnviado) {
          const telaAtual = useNavegacaoStore.getState().telaAtual;
          if (telaAtual === "boas-vindas") {
            useNavegacaoStore.getState().irPara("espera");
          }
        }
      }
    } catch (erro) {
      set({
        inicializado: true,
        erroEntrada:
          erro instanceof Error
            ? erro.message
            : "Não foi possível ler os dados da sua conta neste navegador.",
      });
    }
  },

  entrar: async (nomeInformado) => {
    if (get().processandoEntrada) return false;

    const nomeLimpo = (nomeInformado ?? get().nome).trim();
    if (!nomeLimpo) {
      set({ erroEntrada: "Digite como você quer ser chamado." });
      return false;
    }

    const convite = get().convite ?? extrairConviteDaHash();
    set({ processandoEntrada: true, erroEntrada: null, nome: nomeLimpo });

    try {
      const pubkeyExistente = get().pubkey ?? (await obterPubkey());
      if (!convite && !pubkeyExistente) {
        set({
          processandoEntrada: false,
          erroEntrada: "Peça um link de convite a quem te chamou",
        });
        return false;
      }

      const pubkey = await criarConta();
      set({ pubkey });

      await publicarPerfil(nomeLimpo);
      await publicarPedidoEntrada(
        nomeLimpo,
        convite ?? CONFIG.codigoConvite,
      );

      gravarStorageSeguro(CHAVE_NOME_LOCAL, nomeLimpo);
      gravarStorageSeguro(CHAVE_PEDIDO_ENVIADO, "1");

      const admin = ehContaAdmin(pubkey);
      set({
        pubkey,
        nome: nomeLimpo,
        pedidoEnviado: true,
        aprovado: admin,
        processandoEntrada: false,
        erroEntrada: null,
      });

      void get().carregarNomeAdmin();
      useNavegacaoStore.getState().irPara(admin ? "feed" : "espera");
      return true;
    } catch (erro) {
      set({
        processandoEntrada: false,
        erroEntrada:
          erro instanceof Error
            ? erro.message
            : "Não foi possível enviar seu pedido agora. Tente novamente.",
      });
      return false;
    }
  },

  entrarComExtensao: async () => {
    if (get().processandoEntrada) return false;
    set({ processandoEntrada: true, erroEntrada: null });

    try {
      const pubkey = await entrarComNip07();
      const mudouDeConta = get().pubkey !== pubkey;
      if (mudouDeConta) {
        removerStorageSeguro(CHAVE_NOME_LOCAL);
        useFeedStore.getState().resetarParaTeste();
        useInteracoesStore.getState().resetarParaTeste();
      }
      removerStorageSeguro(CHAVE_APROVADO);
      gravarStorageSeguro(CHAVE_PEDIDO_ENVIADO, "1");
      set({
        pubkey,
        usandoExtensao: true,
        contaSalva: true,
        pedidoEnviado: true,
        aprovado: ehContaAdmin(pubkey),
        processandoEntrada: false,
        erroEntrada: null,
        semConexao: false,
        ...(mudouDeConta ? { nome: "" } : {}),
      });

      try {
        const nome = await buscarNomePerfil(pubkey);
        if (nome) {
          gravarStorageSeguro(CHAVE_NOME_LOCAL, nome);
          set({ nome });
        }
      } catch {
        // Sem perfil ou sem conexão: segue normalmente
      }

      const aprovado = await get().checarAprovacao();
      if (!aprovado) useNavegacaoStore.getState().irPara("espera");
      return true;
    } catch (erro) {
      set({
        processandoEntrada: false,
        erroEntrada:
          erro instanceof Error
            ? erro.message
            : "Não foi possível entrar com a extensão do navegador.",
      });
      return false;
    }
  },

  atualizarNome: async (novoNome) => {
    const nomeLimpo = novoNome.trim();
    if (!nomeLimpo) {
      return "Digite como você quer ser chamado.";
    }
    const pubkey = (get().pubkey ?? (await obterPubkey()))?.trim().toLowerCase();
    if (!pubkey) {
      return "Nenhuma conta ativa neste aparelho.";
    }
    try {
      await publicarPerfil(nomeLimpo);
      gravarStorageSeguro(CHAVE_NOME_LOCAL, nomeLimpo);
      set({ nome: nomeLimpo });
      useFeedStore.setState((estado) => ({
        perfis: { ...estado.perfis, [pubkey]: nomeLimpo },
      }));
      return null;
    } catch (erro) {
      return erro instanceof ErroSemConexao
        ? erro.message
        : "Não foi possível atualizar seu nome agora. Tente de novo.";
    }
  },

  checarAprovacao: async () => {
    const pubkey = get().pubkey ?? (await obterPubkey());
    if (!pubkey) return false;

    const adminPubkey = CONFIG.adminPubkey.trim();
    if (!adminPubkey) return false;

    try {
      const aprovado = await verificarMembroAprovado(pubkey, adminPubkey);
      set({ semConexao: false });
      if (aprovado) {
        gravarStorageSeguro(CHAVE_APROVADO, "1");
        set({ aprovado: true, pubkey });
        const telaAtual = useNavegacaoStore.getState().telaAtual;
        if (telaAtual === "boas-vindas" || telaAtual === "espera") {
          useNavegacaoStore.getState().irPara("feed");
        }
        return true;
      }
    } catch (erro) {
      // Checagem periódica: não navega nem quebra; só sinaliza a falta de conexão
      if (erro instanceof ErroSemConexao) {
        set({ semConexao: true });
      }
    }
    return false;
  },

  salvarConta: async (senha, confirmacao) => {
    const erroSenha = validarSenhaNova(senha, confirmacao);
    if (erroSenha) return erroSenha;
    try {
      const ncryptsec = await exportarContaCriptografada(senha);
      baixarArquivoConta(ncryptsec);
      gravarStorageSeguro(CHAVE_CONTA_SALVA, "1");
      set({ contaSalva: true });
      return null;
    } catch (erro) {
      return erro instanceof Error && erro.message
        ? erro.message
        : "Não foi possível salvar sua conta agora. Tente de novo.";
    }
  },

  restaurarConta: async (conteudo, senha, substituirExistente = false) => {
    const ncryptsec = extrairContaSalva(conteudo);
    if (!ncryptsec) {
      return { ok: false, motivo: "erro", mensagem: ERRO_ARQUIVO_INVALIDO };
    }
    if (!senha) {
      return {
        ok: false,
        motivo: "erro",
        mensagem: "Digite a senha que você usou ao salvar a conta.",
      };
    }

    let existe = false;
    try {
      existe = await possuiConta();
    } catch (erro) {
      return {
        ok: false,
        motivo: "erro",
        mensagem:
          erro instanceof Error
            ? erro.message
            : "Não foi possível ler os dados deste aparelho.",
      };
    }
    if (existe && !substituirExistente) {
      return {
        ok: false,
        motivo: "confirmacao",
        mensagem:
          "Já existe uma conta neste aparelho. Confirme para substituí-la.",
      };
    }

    let pubkey: string;
    try {
      pubkey = await restaurarContaCriptografada(ncryptsec, senha, {
        substituirExistente: true,
      });
    } catch (erro) {
      // Falha ao gravar no aparelho tem mensagem própria; o resto (senha/arquivo) é genérico
      const msg = erro instanceof Error ? erro.message : "";
      const falhaDeArmazenamento = /armazenamento|aparelho|navegador/i.test(msg);
      return {
        ok: false,
        motivo: "erro",
        mensagem: falhaDeArmazenamento ? msg : ERRO_SENHA_INCORRETA,
      };
    }

    // A conta restaurada vem de um arquivo salvo: já está "salva"
    const mudouDeConta = get().pubkey !== pubkey;
    if (mudouDeConta) {
      removerStorageSeguro(CHAVE_NOME_LOCAL);
      useFeedStore.getState().resetarParaTeste();
      useInteracoesStore.getState().resetarParaTeste();
    }
    removerStorageSeguro(CHAVE_APROVADO);
    gravarStorageSeguro(CHAVE_CONTA_SALVA, "1");
    gravarStorageSeguro(CHAVE_PEDIDO_ENVIADO, "1");
    set({
      pubkey,
      pedidoEnviado: true,
      contaSalva: true,
      usandoExtensao: false,
      aprovado: false,
      semConexao: false,
      ...(mudouDeConta ? { nome: "" } : {}),
    });

    try {
      const nome = await buscarNomePerfil(pubkey);
      if (nome) {
        gravarStorageSeguro(CHAVE_NOME_LOCAL, nome);
        set({ nome });
      }
    } catch {
      // Sem o nome o app funciona; ele aparece quando o perfil carregar
    }

    const aprovado = await get().checarAprovacao();
    if (!aprovado) useNavegacaoStore.getState().irPara("espera");
    return { ok: true };
  },

  sair: async () => {
    if (!get().contaSalva && !get().usandoExtensao && !ehContaNip07()) {
      return "Salve sua conta antes de sair, ou você perde o acesso para sempre.";
    }
    try {
      await limparConta();
    } catch (erro) {
      return erro instanceof Error
        ? erro.message
        : "Não foi possível sair agora. Tente de novo.";
    }
    removerStorageSeguro(CHAVE_NOME_LOCAL);
    removerStorageSeguro(CHAVE_PEDIDO_ENVIADO);
    removerStorageSeguro(CHAVE_CONTA_SALVA);
    removerStorageSeguro(CHAVE_APROVADO);
    useFeedStore.getState().resetarParaTeste();
    useInteracoesStore.getState().resetarParaTeste();
    set({
      pubkey: null,
      nome: "",
      nomeAdmin: "o administrador",
      pedidoEnviado: false,
      aprovado: false,
      processandoEntrada: false,
      erroEntrada: null,
      semConexao: false,
      contaSalva: false,
      usandoExtensao: false,
    });
    useNavegacaoStore.getState().irPara("boas-vindas");
    return null;
  },

  resetarParaTeste: () => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(CHAVE_NOME_LOCAL);
        window.localStorage.removeItem(CHAVE_PEDIDO_ENVIADO);
        window.localStorage.removeItem(CHAVE_CONTA_SALVA);
        window.localStorage.removeItem(CHAVE_APROVADO);
      } catch {
        // Ignorado
      }
    }
    set({
      pubkey: null,
      nome: "",
      convite: extrairConviteDaHash(),
      nomeAdmin: "o administrador",
      pedidoEnviado: false,
      aprovado: false,
      processandoEntrada: false,
      erroEntrada: null,
      inicializado: false,
      semConexao: false,
      contaSalva: false,
      usandoExtensao: false,
    });
  },
}));

if (typeof window !== "undefined") {
  window.addEventListener("hashchange", () => {
    useContaStore.getState().sincronizarConviteUrl();
  });
}
