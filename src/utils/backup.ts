/**
 * Salvar e restaurar conta (SPEC §5.4). Módulo puro: sem React e sem acesso à chave.
 * A chave privada só existe em `src/nostr`; aqui só circula o texto criptografado.
 */

export const TAMANHO_MINIMO_SENHA = 8;
export const NOME_ARQUIVO_CONTA = "minha-conta.txt";
export const PREFIXO_CONTA_SALVA = "ncryptsec1";

export const ERRO_ARQUIVO_INVALIDO =
  "Esse arquivo não parece ser de uma conta salva. Escolha o arquivo minha-conta.txt.";
export const ERRO_SENHA_INCORRETA =
  "Senha incorreta ou arquivo danificado. Confira a senha e tente de novo.";

/** Devolve a mensagem de erro em português, ou `null` se a senha e a confirmação estão válidas. */
export function validarSenhaNova(
  senha: string,
  confirmacao: string,
): string | null {
  if (senha.length < TAMANHO_MINIMO_SENHA) {
    return `A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`;
  }
  if (senha !== confirmacao) {
    return "As duas senhas não são iguais.";
  }
  return null;
}

/**
 * Extrai o texto da conta do conteúdo do arquivo (ou colado): ignora espaços, quebras de linha
 * e aspas ao redor. Devolve `null` se não parecer uma conta salva.
 */
export function extrairContaSalva(conteudo: string): string | null {
  const limpo = conteudo.trim().replace(/^["']+|["']+$/g, "").trim();
  if (!limpo || /\s/.test(limpo)) return null;
  return limpo.toLowerCase().startsWith(PREFIXO_CONTA_SALVA) ? limpo : null;
}

/** Baixa o texto como `minha-conta.txt` (Blob + âncora). */
export function baixarArquivoConta(
  texto: string,
  nomeArquivo: string = NOME_ARQUIVO_CONTA,
): void {
  const blob = new Blob([texto], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const ancora = document.createElement("a");
  ancora.href = url;
  ancora.download = nomeArquivo;
  ancora.rel = "noopener";
  document.body.appendChild(ancora);
  ancora.click();
  ancora.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
