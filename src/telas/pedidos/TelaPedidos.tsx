import { useEffect, useRef, useState } from "react";
import { AvatarIniciais } from "../../componentes/AvatarIniciais";
import { AvisoSemConexao } from "../../componentes/AvisoSemConexao";
import { copiarTextoParaAreaDeTransferencia } from "../../componentes/IdentificadorConta";
import { CONFIG } from "../../config";
import { ehContaAdmin, useContaStore } from "../../stores/conta";
import { montarLinkConvite, usePedidosStore } from "../../stores/pedidos";

function formatarTempoRelativo(timestampSegundos: number): string {
  const agora = Math.floor(Date.now() / 1000);
  const diff = Math.max(0, agora - timestampSegundos);
  if (diff < 60) return "agora mesmo";
  const minutos = Math.floor(diff / 60);
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `há ${dias} d`;
}

export function TelaPedidos() {
  const pubkey = useContaStore((s) => s.pubkey);
  const ehAdmin = ehContaAdmin(pubkey);

  const carregando = usePedidosStore((s) => s.carregando);
  const aprovandoPubkey = usePedidosStore((s) => s.aprovandoPubkey);
  const removendoPubkey = usePedidosStore((s) => s.removendoPubkey);
  const erro = usePedidosStore((s) => s.erro);
  const semConexao = usePedidosStore((s) => s.semConexao);
  const todosPedidos = usePedidosStore((s) => s.todosPedidos);
  const membros = usePedidosStore((s) => s.membros);
  const perfisMembros = usePedidosStore((s) => s.perfisMembros);
  const ignorados = usePedidosStore((s) => s.ignorados);
  const carregar = usePedidosStore((s) => s.carregar);
  const iniciarAssinatura = usePedidosStore((s) => s.iniciarAssinatura);
  const aprovar = usePedidosStore((s) => s.aprovar);
  const removerMembro = usePedidosStore((s) => s.removerMembro);
  const ignorar = usePedidosStore((s) => s.ignorar);
  const obterPedidosPendentes = usePedidosStore((s) => s.obterPedidosPendentes);

  const [statusConvite, setStatusConvite] = useState<
    "idle" | "copiado" | "erro"
  >("idle");
  const [confirmarRemover, setConfirmarRemover] = useState<{
    pubkey: string;
    nome: string;
  } | null>(null);
  const cancelarRemoverRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!ehAdmin) return;
    void carregar();
    const fecharAssinatura = iniciarAssinatura();
    return () => {
      fecharAssinatura();
    };
  }, [ehAdmin, carregar, iniciarAssinatura]);

  useEffect(() => {
    if (!confirmarRemover) return;
    cancelarRemoverRef.current?.focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !removendoPubkey) {
        setConfirmarRemover(null);
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [confirmarRemover, removendoPubkey]);

  // Recalcula a lista pendente sempre que todosPedidos, membros ou ignorados mudam
  void todosPedidos;
  void membros;
  void ignorados;
  const pedidosPendentes = obterPedidosPendentes();
  const operacaoEmAndamento = Boolean(aprovandoPubkey || removendoPubkey);

  const aoCopiarConvite = async () => {
    const link = montarLinkConvite();
    const ok = await copiarTextoParaAreaDeTransferencia(link);
    setStatusConvite(ok ? "copiado" : "erro");
    window.setTimeout(() => setStatusConvite("idle"), 2500);
  };

  if (!ehAdmin) {
    return (
      <section className="mx-auto max-w-xl space-y-4 px-4 pb-10 pt-4">
        <div className="rounded-xl border border-border bg-card p-5 text-center text-sm text-muted-foreground">
          Apenas o administrador do grupo pode acessar esta tela.
        </div>
      </section>
    );
  }

  const adminNormalizado = CONFIG.adminPubkey.trim().toLowerCase();

  return (
    <section className="mx-auto max-w-xl space-y-6 px-4 pb-10 pt-4">
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => void aoCopiarConvite()}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold text-secondary-foreground transition-opacity hover:opacity-90"
        >
          {statusConvite === "copiado"
            ? "Link de convite copiado"
            : "Copiar link de convite"}
        </button>
        {statusConvite === "copiado" && (
          <p role="status" className="text-center text-xs font-medium text-success">
            Link copiado para a área de transferência.
          </p>
        )}
        {statusConvite === "erro" && (
          <p role="alert" className="text-center text-xs font-medium text-destructive">
            Não foi possível copiar o link. Copie o endereço manualmente.
          </p>
        )}
      </div>

      {semConexao && <AvisoSemConexao aoTentarDeNovo={() => void carregar()} />}

      {erro && !semConexao && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm font-medium text-destructive"
        >
          {erro}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">
          Pedidos pendentes ({pedidosPendentes.length})
        </h2>

        {carregando && pedidosPendentes.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-5 text-center text-sm text-muted-foreground">
            Carregando pedidos...
          </div>
        ) : pedidosPendentes.length === 0 && semConexao ? null : pedidosPendentes.length ===
          0 ? (
          <div className="rounded-xl border border-border bg-card p-5 text-center text-sm text-muted-foreground">
            Nenhum pedido pendente.
          </div>
        ) : (
          <ul className="space-y-3" aria-label="Lista de pedidos de entrada">
            {pedidosPendentes.map((pedido) => {
              const aprovandoEste = aprovandoPubkey === pedido.pubkey;
              return (
                <li
                  key={pedido.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <AvatarIniciais
                      nome={pedido.nome}
                      semente={pedido.pubkey}
                      tamanho="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-foreground">
                        {pedido.nome}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatarTempoRelativo(pedido.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="ml-auto flex items-center gap-2">
                    <button
                      type="button"
                      disabled={operacaoEmAndamento}
                      onClick={() => ignorar(pedido.pubkey)}
                      className="min-h-11 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary disabled:opacity-40"
                    >
                      Ignorar
                    </button>
                    <button
                      type="button"
                      disabled={operacaoEmAndamento}
                      onClick={() => void aprovar(pedido.pubkey)}
                      className="btn-fluor min-h-11 rounded-full px-5 text-sm font-semibold disabled:opacity-40"
                    >
                      {aprovandoEste ? "Aprovando..." : "Aprovar"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-foreground">
          Membros do grupo ({membros.length})
        </h2>

        {membros.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-5 text-center text-sm text-muted-foreground">
            Nenhum membro carregado.
          </div>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card" aria-label="Lista de membros do grupo">
            {membros.map((pk) => {
              const pkNorm = pk.toLowerCase();
              const ehProprioAdmin = pkNorm === adminNormalizado;
              const nomeMembro =
                perfisMembros[pkNorm]?.trim() ||
                (ehProprioAdmin ? "Administrador" : "Membro");
              const removendoEste = removendoPubkey === pkNorm;
              return (
                <li
                  key={pkNorm}
                  className="flex items-center justify-between gap-3 p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <AvatarIniciais
                      nome={nomeMembro}
                      semente={pkNorm}
                      tamanho="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {nomeMembro}
                      </p>
                      {ehProprioAdmin && (
                        <p className="text-xs text-muted-foreground">
                          Administrador
                        </p>
                      )}
                    </div>
                  </div>

                  {!ehProprioAdmin && (
                    <button
                      type="button"
                      disabled={operacaoEmAndamento}
                      onClick={() =>
                        setConfirmarRemover({ pubkey: pkNorm, nome: nomeMembro })
                      }
                      className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-40"
                    >
                      {removendoEste ? "Removendo..." : "Remover"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {confirmarRemover && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 px-5"
          onClick={() => !removendoPubkey && setConfirmarRemover(null)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="titulo-remover-membro"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-popover"
          >
            <h2
              id="titulo-remover-membro"
              className="text-lg font-semibold text-foreground"
            >
              Remover {confirmarRemover.nome} do grupo?
            </h2>
            <p className="text-sm text-muted-foreground">
              As publicações e comentários dessa pessoa deixarão de aparecer no
              grupo. Você poderá aprová-la novamente se precisar.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={Boolean(removendoPubkey)}
                onClick={async () => {
                  const alvo = confirmarRemover.pubkey;
                  const ok = await removerMembro(alvo);
                  if (ok) setConfirmarRemover(null);
                }}
                className="min-h-11 rounded-xl bg-destructive px-4 text-sm font-medium text-destructive-foreground disabled:opacity-40"
              >
                {removendoPubkey ? "Removendo..." : "Remover"}
              </button>
              <button
                ref={cancelarRemoverRef}
                type="button"
                disabled={Boolean(removendoPubkey)}
                onClick={() => setConfirmarRemover(null)}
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
