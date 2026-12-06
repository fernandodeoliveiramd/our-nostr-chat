import { type FormEvent, useState } from "react";
import { FormularioRestaurarConta } from "../../componentes/FormularioRestaurarConta";
import { MarcaDunas } from "../../componentes/MarcaDunas";
import { temExtensaoNip07 } from "../../nostr";
import { useContaStore } from "../../stores/conta";

export function TelaBoasVindas() {
  const [restaurando, setRestaurando] = useState(false);
  const nome = useContaStore((s) => s.nome);
  const convite = useContaStore((s) => s.convite);
  const pubkey = useContaStore((s) => s.pubkey);
  const processandoEntrada = useContaStore((s) => s.processandoEntrada);
  const erroEntrada = useContaStore((s) => s.erroEntrada);
  const definirNome = useContaStore((s) => s.definirNome);
  const entrar = useContaStore((s) => s.entrar);
  const entrarComExtensao = useContaStore((s) => s.entrarComExtensao);

  const semConviteESemConta = !convite && !pubkey;
  const extensaoDisponivel = temExtensaoNip07();

  const aoSubmeter = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (processandoEntrada) return;
    void entrar();
  };

  return (
    <section className="min-h-dvh bg-background">
      {/* Faixa superior chapada Flúor (IDENTIDADE.md §6.1) */}
      <div className="flex h-[220px] flex-col items-center justify-center bg-primary px-5 pb-10 pt-[env(safe-area-inset-top)]">
        <MarcaDunas tamanho={64} />
        <p className="mt-3 text-base font-semibold tracking-[-0.02em] text-primary-foreground">
          Dunas Chat
        </p>
      </div>

      <div className="-mt-12 flex justify-center px-5 pb-10">
        <div className="w-full max-w-[490px] rounded-3xl border border-border bg-card p-7 text-card-foreground shadow-welcome sm:p-8">
          {restaurando ? (
            <FormularioRestaurarConta aoCancelar={() => setRestaurando(false)} />
          ) : semConviteESemConta ? (
            <div className="space-y-3 text-center">
              <h1 className="text-title font-semibold text-foreground">
                Peça um link de convite a quem te chamou
              </h1>
              <p className="text-base text-muted-foreground">
                Para criar sua conta e entrar no grupo, abra o link de convite
                que você recebeu.
              </p>
            </div>
          ) : (
            <form onSubmit={aoSubmeter} noValidate>
              <h1 className="text-title font-semibold text-foreground">
                Como você quer ser chamado?
              </h1>
              <p className="mt-2 text-base text-muted-foreground">
                Escolha seu nome para entrar no grupo.
              </p>
              <p className="mt-3 rounded-xl bg-secondary px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                Grupo curado por aprovação. Quem conhecer o endereço do servidor
                consegue ler o que for publicado — não envie informações
                confidenciais.
              </p>
              <div className="mt-5 space-y-4">
                <input
                  type="text"
                  aria-label="Como você quer ser chamado?"
                  placeholder="Seu nome"
                  autoComplete="name"
                  value={nome}
                  disabled={processandoEntrada}
                  onChange={(e) => definirNome(e.target.value)}
                  className="h-12 w-full rounded-xl border border-input bg-background px-4 text-base text-foreground placeholder:text-muted-foreground disabled:opacity-40"
                />
                {erroEntrada && (
                  <p
                    role="alert"
                    className="text-sm font-medium text-destructive"
                  >
                    {erroEntrada}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={processandoEntrada}
                  aria-busy={processandoEntrada}
                  className="btn-fluor min-h-13 w-full rounded-full px-7 py-3 text-base font-semibold shadow-xs disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {processandoEntrada ? "Entrando..." : "Entrar"}
                </button>
              </div>
            </form>
          )}

          {!restaurando && (
            <div className="mt-4 flex flex-col items-center gap-1 text-center">
              <button
                type="button"
                disabled={processandoEntrada}
                onClick={() => setRestaurando(true)}
                className="inline-flex min-h-11 items-center justify-center px-4 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground disabled:opacity-40"
              >
                Já tenho conta
              </button>

              {extensaoDisponivel && (
                <button
                  type="button"
                  data-testid="botao-entrar-nip07"
                  disabled={processandoEntrada}
                  onClick={() => void entrarComExtensao()}
                  className="inline-flex min-h-11 items-center justify-center px-4 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground disabled:opacity-40"
                >
                  Entrar com extensão do navegador
                </button>
              )}

              {erroEntrada && semConviteESemConta && (
                <p
                  role="alert"
                  className="mt-1 text-sm font-medium text-destructive"
                >
                  {erroEntrada}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
