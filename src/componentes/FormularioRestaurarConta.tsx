import { type ChangeEvent, type FormEvent, useState } from "react";
import { useContaStore } from "../stores/conta";
import { NOME_ARQUIVO_CONTA } from "../utils/backup";

const CLASSE_CAMPO =
  "h-12 w-full rounded-xl border border-input bg-background px-4 text-base text-foreground placeholder:text-muted-foreground disabled:opacity-40";

interface Props {
  aoCancelar: () => void;
}

/** "Já tenho conta" (SPEC §5.4): arquivo (ou texto colado) + senha. */
export function FormularioRestaurarConta({ aoCancelar }: Props) {
  const restaurarConta = useContaStore((s) => s.restaurarConta);
  const contaSalva = useContaStore((s) => s.contaSalva);

  const [conteudo, setConteudo] = useState("");
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [processando, setProcessando] = useState(false);
  const [pedirConfirmacao, setPedirConfirmacao] = useState(false);

  const aoEscolherArquivo = async (e: ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setErro(null);
    try {
      // Arquivo de conta tem poucas centenas de bytes; recusa o que for claramente outra coisa
      if (arquivo.size > 10_000) throw new Error("grande");
      setConteudo(await arquivo.text());
      setNomeArquivo(arquivo.name);
    } catch {
      setNomeArquivo(null);
      setConteudo("");
      setErro(
        `Não foi possível ler esse arquivo. Escolha o arquivo ${NOME_ARQUIVO_CONTA}.`,
      );
    }
  };

  const restaurar = async (substituir: boolean) => {
    setProcessando(true);
    setErro(null);
    const resultado = await restaurarConta(conteudo, senha, substituir);
    setProcessando(false);
    if (resultado.ok) return;
    if (resultado.motivo === "confirmacao") {
      setPedirConfirmacao(true);
      return;
    }
    setPedirConfirmacao(false);
    setErro(resultado.mensagem);
  };

  const aoSubmeter = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (processando) return;
    void restaurar(false);
  };

  if (pedirConfirmacao) {
    return (
      <div
        role="alertdialog"
        data-testid="confirmar-substituir-conta"
        className="space-y-4"
      >
        <h1 className="text-title font-semibold text-foreground">
          Substituir a conta deste aparelho?
        </h1>
        <p className="text-base text-muted-foreground">
          Já existe uma conta neste aparelho. Se continuar, ela será trocada
          pela conta do arquivo.
          {contaSalva
            ? ""
            : " Você ainda não salvou a conta que está aqui: sem um arquivo salvo, ela será perdida para sempre."}
        </p>
        {erro && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {erro}
          </p>
        )}
        <button
          type="button"
          disabled={processando}
          onClick={() => void restaurar(true)}
          className="min-h-13 w-full rounded-full bg-destructive px-7 py-3 text-base font-medium text-destructive-foreground disabled:opacity-60"
        >
          {processando ? "Restaurando..." : "Substituir a conta"}
        </button>
        <button
          type="button"
          disabled={processando}
          onClick={() => setPedirConfirmacao(false)}
          className="min-h-11 w-full text-sm text-muted-foreground underline underline-offset-4"
        >
          Cancelar
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={aoSubmeter} noValidate>
      <h1 className="text-title font-semibold text-foreground">
        Já tenho conta
      </h1>
      <p className="mt-2 text-base text-muted-foreground">
        Escolha o arquivo {NOME_ARQUIVO_CONTA} que você salvou e digite a senha.
      </p>
      <div className="mt-6 space-y-4">
        <label className="block text-sm font-medium text-foreground">
          Arquivo da conta
          <input
            type="file"
            accept=".txt,text/plain"
            aria-label="Arquivo da conta"
            disabled={processando}
            onChange={(e) => void aoEscolherArquivo(e)}
            className="mt-1.5 block w-full text-sm text-muted-foreground file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-secondary file:px-4 file:text-sm file:font-medium file:text-secondary-foreground"
          />
        </label>
        {nomeArquivo && (
          <p className="text-sm text-muted-foreground">
            Arquivo escolhido: {nomeArquivo}
          </p>
        )}
        <textarea
          rows={2}
          aria-label="Ou cole o conteúdo do arquivo"
          placeholder="Ou cole aqui o conteúdo do arquivo"
          value={conteudo}
          disabled={processando}
          onChange={(e) => {
            setConteudo(e.target.value);
            setNomeArquivo(null);
          }}
          className="w-full resize-none rounded-xl border border-input bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        />
        <input
          type="password"
          aria-label="Senha da conta"
          placeholder="Senha"
          autoComplete="current-password"
          value={senha}
          disabled={processando}
          onChange={(e) => setSenha(e.target.value)}
          className={CLASSE_CAMPO}
        />
        {erro && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {erro}
          </p>
        )}
        <button
          type="submit"
          disabled={processando}
          aria-busy={processando}
          className="btn-fluor min-h-13 w-full rounded-full px-7 py-3 text-base font-semibold shadow-xs disabled:cursor-not-allowed disabled:opacity-40"
        >
          {processando ? "Restaurando..." : "Restaurar minha conta"}
        </button>
        <button
          type="button"
          disabled={processando}
          onClick={aoCancelar}
          className="min-h-11 w-full text-sm text-muted-foreground underline underline-offset-4"
        >
          Voltar
        </button>
      </div>
    </form>
  );
}
