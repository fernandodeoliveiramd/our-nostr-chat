import { useEffect } from "react";
import { AvisoSemConexao } from "../../componentes/AvisoSemConexao";
import { adminNaoConfigurado } from "../../componentes/BannerAdminNaoConfigurado";
import { IdentificadorConta } from "../../componentes/IdentificadorConta";
import { MarcaDunas } from "../../componentes/MarcaDunas";
import { CONFIG } from "../../config";
import { useContaStore } from "../../stores/conta";

const INTERVALO_CHECAGEM_MS = 30_000;

export function TelaEspera() {
  const nomeAdmin = useContaStore((s) => s.nomeAdmin);
  const carregarNomeAdmin = useContaStore((s) => s.carregarNomeAdmin);
  const checarAprovacao = useContaStore((s) => s.checarAprovacao);
  const semConexao = useContaStore((s) => s.semConexao);
  const emBootstrap = adminNaoConfigurado(CONFIG.adminPubkey);

  useEffect(() => {
    void carregarNomeAdmin();
    void checarAprovacao();

    const idIntervalo = window.setInterval(() => {
      void checarAprovacao();
    }, INTERVALO_CHECAGEM_MS);

    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "visible") {
        void checarAprovacao();
      }
    };

    const aoFocarJanela = () => {
      void checarAprovacao();
    };

    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("focus", aoFocarJanela);

    return () => {
      window.clearInterval(idIntervalo);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("focus", aoFocarJanela);
    };
  }, [carregarNomeAdmin, checarAprovacao]);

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
        <div className="w-full max-w-[490px] space-y-6 rounded-3xl border border-border bg-card p-7 text-center text-card-foreground shadow-welcome sm:p-8">
          <div className="flex flex-col items-center">
            <div
              aria-hidden="true"
              className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-foreground"
            >
              <svg
                viewBox="0 0 24 24"
                width="24"
                height="24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </div>
            <h1 className="text-2xl font-semibold text-foreground">
              Pedido enviado.
            </h1>
            <p className="mt-3 text-base text-muted-foreground">
              Você entra assim que {nomeAdmin} aprovar.
            </p>
          </div>

          {semConexao && (
            <AvisoSemConexao aoTentarDeNovo={() => void checarAprovacao()} />
          )}

          {emBootstrap && <IdentificadorConta centralizado />}
        </div>
      </div>
    </section>
  );
}
