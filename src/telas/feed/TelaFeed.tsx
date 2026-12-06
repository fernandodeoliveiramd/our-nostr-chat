import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { AvisoInteracoes } from "../../componentes/AvisoInteracoes";
import { AvisoPedidos } from "../../componentes/AvisoPedidos";
import { AvisoSalvarConta } from "../../componentes/AvisoSalvarConta";
import { AvisoSemConexao } from "../../componentes/AvisoSemConexao";
import { CartaoPublicacao } from "../../componentes/CartaoPublicacao";
import { agruparPorPublicacao } from "../../nostr";
import { useFeedStore } from "../../stores/feed";
import { useInteracoesStore } from "../../stores/interacoes";
import { useNavegacaoStore } from "../../stores/navegacao";

export { formatarTempoRelativoFeed } from "../../componentes/CartaoPublicacao";

export function TelaFeed() {
  const irPara = useNavegacaoStore((s) => s.irPara);
  const publicacoes = useFeedStore((s) => s.publicacoes);
  const carregandoInicial = useFeedStore((s) => s.carregandoInicial);
  const carregandoMais = useFeedStore((s) => s.carregandoMais);
  const temMais = useFeedStore((s) => s.temMais);
  const erro = useFeedStore((s) => s.erro);
  const semConexao = useFeedStore((s) => s.semConexao);
  const carregarInicial = useFeedStore((s) => s.carregarInicial);
  const carregarMais = useFeedStore((s) => s.carregarMais);
  const membros = useFeedStore((s) => s.membros);
  const iniciarAssinatura = useFeedStore((s) => s.iniciarAssinatura);

  const sincronizarInteracoes = useInteracoesStore((s) => s.sincronizar);
  const eventosInteracoes = useInteracoesStore((s) => s.eventos);
  const grupos = useMemo(
    () => agruparPorPublicacao(Object.values(eventosInteracoes)),
    [eventosInteracoes],
  );

  const sentinelaRef = useRef<HTMLDivElement | null>(null);

  // Volta à posição de rolagem em que o feed estava ao abrir uma publicação
  useLayoutEffect(() => {
    const { rolagemFeed, limparRolagemFeed } = useNavegacaoStore.getState();
    if (rolagemFeed !== null) {
      window.scrollTo(0, rolagemFeed);
      limparRolagemFeed();
    }
  }, []);

  // Comentários e reações das publicações carregadas: busca em lotes + uma assinatura viva
  const idsPublicacoes = useMemo(
    () => publicacoes.map((p) => p.id).join(","),
    [publicacoes],
  );
  useEffect(() => {
    if (!idsPublicacoes || membros.length === 0) return;
    void sincronizarInteracoes(idsPublicacoes.split(","), membros);
  }, [idsPublicacoes, membros, sincronizarInteracoes]);
  useEffect(
    () => () => useInteracoesStore.getState().encerrarAssinatura(),
    [],
  );

  // Evita refetch total desnecessário ao voltar de Publicação/Conta/Pedidos quando já há dados
  useEffect(() => {
    const estado = useFeedStore.getState();
    if (estado.membros.length === 0 || estado.publicacoes.length === 0) {
      void carregarInicial();
    }
  }, [carregarInicial]);

  const chaveMembros = useMemo(() => membros.join(","), [membros]);
  useEffect(() => {
    if (!chaveMembros) return;
    return iniciarAssinatura();
  }, [chaveMembros, iniciarAssinatura]);

  useEffect(() => {
    if (!temMais || carregandoInicial || carregandoMais) return;

    const aoRolarJanela = () => {
      const alturaDocumento = document.documentElement.scrollHeight;
      const posicaoAtual = window.innerHeight + window.scrollY;
      if (alturaDocumento - posicaoAtual <= 240) {
        void carregarMais();
      }
    };

    window.addEventListener("scroll", aoRolarJanela, { passive: true });

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && sentinelaRef.current) {
      observer = new IntersectionObserver(
        (entradas) => {
          if (entradas.some((e) => e.isIntersecting)) {
            void carregarMais();
          }
        },
        { rootMargin: "240px" },
      );
      observer.observe(sentinelaRef.current);
    }

    return () => {
      window.removeEventListener("scroll", aoRolarJanela);
      observer?.disconnect();
    };
  }, [temMais, carregandoInicial, carregandoMais, carregarMais]);

  return (
    <section className="mx-auto max-w-xl space-y-3 px-4 pb-28 pt-3">
      <AvisoPedidos />
      <AvisoSalvarConta />

      {semConexao && (
        <AvisoSemConexao
          aoTentarDeNovo={() =>
            void (publicacoes.length === 0 ? carregarInicial() : carregarMais())
          }
        />
      )}

      {erro && !semConexao && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm font-medium text-destructive"
        >
          {erro}
        </div>
      )}

      <AvisoInteracoes
        aoTentarDeNovo={() =>
          void useInteracoesStore.getState().sincronizar(
            publicacoes.map((p) => p.id),
            membros,
          )
        }
      />

      {carregandoInicial && publicacoes.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          Carregando publicações...
        </div>
      ) : publicacoes.length === 0 && semConexao ? null : publicacoes.length ===
        0 ? (
        <div className="py-12 text-center">
          <p className="text-message text-muted-foreground">
            Nenhuma publicação ainda.
          </p>
        </div>
      ) : (
        <div aria-label="Publicações do grupo">
          {publicacoes.map((post) => (
            <CartaoPublicacao
              key={post.id}
              post={post}
              interacoes={grupos.get(post.id)}
            />
          ))}

          <div ref={sentinelaRef} aria-hidden="true" className="h-1" />

          {temMais && (
            <div className="pt-4 text-center">
              <button
                type="button"
                disabled={carregandoMais}
                onClick={() => void carregarMais()}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-secondary px-5 text-sm font-medium text-secondary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                {carregandoMais
                  ? "Carregando mais..."
                  : "Carregar mais publicações"}
              </button>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => irPara("compositor")}
        aria-label="Nova publicação"
        className="btn-fluor fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full text-2xl font-semibold shadow-fab active:scale-[0.96]"
      >
        +
      </button>
    </section>
  );
}
