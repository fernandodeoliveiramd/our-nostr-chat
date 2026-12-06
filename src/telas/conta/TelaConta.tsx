import { type FormEvent, useEffect, useRef, useState } from "react";
import { AvatarIniciais } from "../../componentes/AvatarIniciais";
import { adminNaoConfigurado } from "../../componentes/BannerAdminNaoConfigurado";
import { IdentificadorConta } from "../../componentes/IdentificadorConta";
import { CONFIG } from "../../config";
import { ehContaAdmin, useContaStore } from "../../stores/conta";
import {
  type PreferenciaTema,
  useNavegacaoStore,
} from "../../stores/navegacao";
import {
  NOME_ARQUIVO_CONTA,
  TAMANHO_MINIMO_SENHA,
} from "../../utils/backup";

const CLASSE_CAMPO =
  "h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground disabled:opacity-40";

const OPCOES_TEMA: ReadonlyArray<{ valor: PreferenciaTema; rotulo: string }> = [
  { valor: "auto", rotulo: "Automático" },
  { valor: "claro", rotulo: "Claro" },
  { valor: "escuro", rotulo: "Escuro" },
];

export function TelaConta() {
  const nome = useContaStore((s) => s.nome);
  const irPara = useNavegacaoStore((s) => s.irPara);
  const preferenciaTema = useNavegacaoStore((s) => s.preferenciaTema);
  const definirPreferenciaTema = useNavegacaoStore(
    (s) => s.definirPreferenciaTema,
  );
  const contaSalva = useContaStore((s) => s.contaSalva);
  const usandoExtensao = useContaStore((s) => s.usandoExtensao);
  const pubkey = useContaStore((s) => s.pubkey);
  const atualizarNome = useContaStore((s) => s.atualizarNome);
  const salvarConta = useContaStore((s) => s.salvarConta);
  const sair = useContaStore((s) => s.sair);

  const emBootstrap = adminNaoConfigurado(CONFIG.adminPubkey);

  const [nomeEditado, setNomeEditado] = useState(nome);
  const [salvandoNome, setSalvandoNome] = useState(false);
  const [erroNome, setErroNome] = useState<string | null>(null);
  const [nomeSalvo, setNomeSalvo] = useState(false);

  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [baixou, setBaixou] = useState(false);

  const [dialogoSair, setDialogoSair] = useState(false);
  const [erroSair, setErroSair] = useState<string | null>(null);
  const [saindo, setSaindo] = useState(false);
  const campoSenhaRef = useRef<HTMLInputElement | null>(null);
  const botaoSairRef = useRef<HTMLButtonElement | null>(null);
  const botaoCancelarDialogoRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setNomeEditado(nome);
  }, [nome]);

  // Diálogo "Sair": foco inicial ao abrir e fechar com Esc (IDENTIDADE.md §6.5)
  useEffect(() => {
    if (!dialogoSair) return;
    botaoCancelarDialogoRef.current?.focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saindo) {
        setDialogoSair(false);
        botaoSairRef.current?.focus();
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [dialogoSair, saindo]);

  const aoSalvarNome = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (salvandoNome) return;
    setSalvandoNome(true);
    setErroNome(null);
    setNomeSalvo(false);
    const mensagem = await atualizarNome(nomeEditado);
    setSalvandoNome(false);
    if (mensagem) {
      setErroNome(mensagem);
      return;
    }
    setNomeSalvo(true);
  };

  const aoSalvar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (salvando) return;
    setSalvando(true);
    setErro(null);
    const mensagem = await salvarConta(senha, confirmacao);
    setSalvando(false);
    if (mensagem) {
      setErro(mensagem);
      return;
    }
    setSenha("");
    setConfirmacao("");
    setBaixou(true);
  };

  const aoSair = async () => {
    setSaindo(true);
    setErroSair(null);
    const mensagem = await sair();
    setSaindo(false);
    if (mensagem) setErroSair(mensagem);
  };

  const irParaSalvar = () => {
    setDialogoSair(false);
    campoSenhaRef.current?.focus();
  };

  const podeSairSemBackup = contaSalva || usandoExtensao;

  return (
    <section className="mx-auto max-w-xl space-y-5 px-4 pb-10 pt-5">
      {pubkey && (
        <form
          onSubmit={(e) => void aoSalvarNome(e)}
          noValidate
          className="space-y-3 rounded-2xl border border-border bg-card p-5"
        >
          <div className="flex items-center gap-3">
            <AvatarIniciais
              nome={nomeEditado || nome}
              semente={pubkey}
              tamanho="lg"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-semibold text-foreground">
                {nome || "Você"}
              </p>
              <p className="text-xs text-muted-foreground">
                {usandoExtensao
                  ? "Conta conectada pela extensão do navegador"
                  : contaSalva
                    ? "Conta salva neste aparelho"
                    : "Conta neste aparelho (ainda não salva)"}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              aria-label="Seu nome no grupo"
              placeholder="Seu nome"
              value={nomeEditado}
              disabled={salvandoNome}
              onChange={(e) => {
                setNomeEditado(e.target.value);
                if (erroNome) setErroNome(null);
                if (nomeSalvo) setNomeSalvo(false);
              }}
              className={CLASSE_CAMPO}
            />
            <button
              type="submit"
              disabled={
                salvandoNome ||
                !nomeEditado.trim() ||
                nomeEditado.trim() === nome.trim()
              }
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full bg-secondary px-5 text-sm font-semibold text-secondary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {salvandoNome ? "Salvando..." : "Salvar nome"}
            </button>
          </div>

          {erroNome && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {erroNome}
            </p>
          )}
          {nomeSalvo && !erroNome && (
            <p role="status" className="text-sm font-medium text-success">
              Nome atualizado.
            </p>
          )}
        </form>
      )}

      {ehContaAdmin(pubkey) && (
        <button
          type="button"
          onClick={() => irPara("pedidos")}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 text-left text-base font-medium text-foreground transition-colors hover:bg-secondary"
        >
          <span>Pedidos e membros do grupo</span>
          <span aria-hidden="true" className="text-muted-foreground">
            ›
          </span>
        </button>
      )}

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold text-foreground">
          Aparência
        </legend>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1">
          {OPCOES_TEMA.map((o) => {
            const ativa = preferenciaTema === o.valor;
            return (
              <label
                key={o.valor}
                className={`flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-2 text-sm font-medium focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring ${
                  ativa
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground"
                }`}
              >
                <input
                  type="radio"
                  name="aparencia"
                  value={o.valor}
                  checked={ativa}
                  onChange={() => definirPreferenciaTema(o.valor)}
                  className="sr-only"
                />
                {o.rotulo}
              </label>
            );
          })}
        </div>
      </fieldset>

      {usandoExtensao ? (
        <div className="space-y-2 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-lg font-semibold text-foreground">
            Conta pela extensão
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Sua chave fica guardada na extensão do navegador e não é salva neste
            site. Você pode sair quando quiser sem precisar baixar arquivo de
            backup.
          </p>
        </div>
      ) : (
        <form
          onSubmit={(e) => void aoSalvar(e)}
          noValidate
          className="space-y-4 rounded-2xl border border-border bg-card p-5"
        >
          <h2 className="text-lg font-semibold text-foreground">
            Salvar minha conta
          </h2>
          <div className="rounded-xl bg-warning-bg p-3.5 text-sm font-medium leading-relaxed text-foreground">
            Sem este arquivo e a senha, não é possível recuperar a conta se você
            trocar ou perder o aparelho.
          </div>

          {contaSalva && (
            <p
              role="status"
              data-testid="conta-salva"
              className="text-sm font-medium text-success"
            >
              Conta salva neste aparelho. Guarde o arquivo e a senha em um lugar
              seguro.
            </p>
          )}

          <div className="space-y-3">
            <input
              ref={campoSenhaRef}
              type="password"
              aria-label="Senha"
              placeholder={`Senha (mínimo ${TAMANHO_MINIMO_SENHA} caracteres)`}
              autoComplete="new-password"
              value={senha}
              disabled={salvando}
              onChange={(e) => setSenha(e.target.value)}
              className={CLASSE_CAMPO}
            />
            <input
              type="password"
              aria-label="Repita a senha"
              placeholder="Repita a senha"
              autoComplete="new-password"
              value={confirmacao}
              disabled={salvando}
              onChange={(e) => setConfirmacao(e.target.value)}
              className={CLASSE_CAMPO}
            />
          </div>

          {erro && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {erro}
            </p>
          )}
          {baixou && !erro && (
            <p role="status" className="text-sm text-muted-foreground">
              O arquivo {NOME_ARQUIVO_CONTA} foi baixado.
            </p>
          )}

          <button
            type="submit"
            disabled={salvando || !pubkey}
            className="btn-fluor min-h-13 w-full rounded-full px-6 text-base font-semibold disabled:opacity-40"
          >
            {salvando ? "Salvando..." : `Baixar ${NOME_ARQUIVO_CONTA}`}
          </button>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Para usar também em outro aparelho (celular ou computador), abra o
            Dunas Chat lá, toque em «Já tenho conta» e escolha este arquivo. No
            iPhone, adicione o site à Tela de Início para evitar que o Safari
            limpe sua conta.
          </p>
        </form>
      )}

      <button
        ref={botaoSairRef}
        type="button"
        disabled={!pubkey}
        onClick={() => {
          setErroSair(null);
          setDialogoSair(true);
        }}
        className="min-h-11 w-full rounded-xl border border-destructive px-4 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:opacity-40"
      >
        Sair
      </button>

      {emBootstrap && <IdentificadorConta />}

      {dialogoSair && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 px-5"
          onClick={() => {
            if (!saindo) {
              setDialogoSair(false);
              botaoSairRef.current?.focus();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-dialogo-sair"
            data-testid="dialogo-sair"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-popover"
          >
            <h2
              id="titulo-dialogo-sair"
              className="text-lg font-semibold text-foreground"
            >
              Sair deste aparelho?
            </h2>
            {usandoExtensao ? (
              <p className="text-base text-muted-foreground">
                Você poderá entrar de novo usando a extensão do navegador.
              </p>
            ) : contaSalva ? (
              <p className="text-base text-muted-foreground">
                Para voltar depois, você vai precisar do arquivo{" "}
                {NOME_ARQUIVO_CONTA} e da senha.
              </p>
            ) : (
              <p
                role="alert"
                className="text-base font-medium text-destructive"
              >
                Você ainda não salvou sua conta. Se sair agora, vai perder o
                acesso para sempre. Salve a conta antes de sair.
              </p>
            )}
            {erroSair && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {erroSair}
              </p>
            )}
            <div className="flex flex-col gap-2">
              {podeSairSemBackup ? (
                <button
                  type="button"
                  disabled={saindo}
                  onClick={() => void aoSair()}
                  className="min-h-11 rounded-xl bg-destructive px-4 text-sm font-medium text-destructive-foreground disabled:opacity-40"
                >
                  {saindo ? "Saindo..." : "Sair"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={irParaSalvar}
                  className="btn-fluor min-h-11 rounded-full px-4 text-sm font-semibold"
                >
                  Salvar minha conta
                </button>
              )}
              <button
                ref={botaoCancelarDialogoRef}
                type="button"
                disabled={saindo}
                onClick={() => {
                  setDialogoSair(false);
                  botaoSairRef.current?.focus();
                }}
                className="min-h-11 rounded-xl px-4 text-sm text-muted-foreground hover:bg-secondary"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
