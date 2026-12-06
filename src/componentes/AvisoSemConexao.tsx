interface AvisoSemConexaoProps {
  aoTentarDeNovo: () => void;
}

export const TEXTO_SEM_CONEXAO = "Sem conexão. Tocar para tentar de novo.";

export function AvisoSemConexao({ aoTentarDeNovo }: AvisoSemConexaoProps) {
  return (
    <button
      type="button"
      role="alert"
      data-testid="aviso-sem-conexao"
      onClick={aoTentarDeNovo}
      className="flex min-h-11 w-full items-center justify-center rounded-xl bg-secondary p-3.5 text-center text-sm font-medium text-foreground transition-opacity hover:opacity-90"
    >
      {TEXTO_SEM_CONEXAO}
    </button>
  );
}
