import { useMemo } from "react";
import { ehContaAdmin, useContaStore } from "../stores/conta";
import { type RotaTela, useNavegacaoStore } from "../stores/navegacao";
import { usePedidosStore } from "../stores/pedidos";
import { AvatarIniciais } from "./AvatarIniciais";
import { MarcaDunas } from "./MarcaDunas";

const TITULOS: Partial<Record<RotaTela, string>> = {
  publicacao: "Publicação",
  conta: "Sua conta",
  pedidos: "Pedidos de entrada",
  compositor: "Nova publicação",
};

/** Telas em que o cabeçalho aparece (só para quem já está no grupo). */
export function telaTemCabecalho(tela: RotaTela): boolean {
  return tela === "feed" || tela in TITULOS;
}

/**
 * Cabeçalho do app (IDENTIDADE.md §6.2).
 * No feed: marca Flúor + "Dunas Chat", atalho "Pedidos" com selo flúor (só admin) e avatar da conta.
 * Nas demais telas: seta de voltar e o título.
 */
export function CabecalhoApp({ tela }: { tela: RotaTela }) {
  const irPara = useNavegacaoStore((s) => s.irPara);
  const voltar = useNavegacaoStore((s) => s.voltar);
  const nome = useContaStore((s) => s.nome);
  const pubkey = useContaStore((s) => s.pubkey);
  const ehAdmin = ehContaAdmin(pubkey);

  const todosPedidos = usePedidosStore((s) => s.todosPedidos);
  const membros = usePedidosStore((s) => s.membros);
  const ignorados = usePedidosStore((s) => s.ignorados);
  const obterPedidosPendentes = usePedidosStore((s) => s.obterPedidosPendentes);
  const totalPedidos = useMemo(
    () => (ehAdmin ? obterPedidosPendentes().length : 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ehAdmin, obterPedidosPendentes, todosPedidos, membros, ignorados],
  );

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/92 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-xl items-center gap-2 px-3">
        {tela === "feed" ? (
          <>
            <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-1">
              <MarcaDunas tamanho={28} />
              <h1 className="truncate text-lg font-semibold tracking-[-0.02em] text-foreground">
                Dunas Chat
              </h1>
            </div>

            {ehAdmin && (
              <button
                type="button"
                onClick={() => irPara("pedidos")}
                aria-label={
                  totalPedidos > 0
                    ? `Pedidos de entrada (${totalPedidos} pendentes)`
                    : "Pedidos de entrada"
                }
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
              >
                <span>Pedidos</span>
                {totalPedidos > 0 && (
                  <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-2xs font-bold leading-none text-primary-foreground">
                    {totalPedidos}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => irPara("conta")}
              aria-label="Minha conta"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            >
              <AvatarIniciais
                nome={nome}
                semente={pubkey ?? nome}
                tamanho="feed"
              />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={voltar}
              aria-label="Voltar"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary"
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
                aria-hidden="true"
              >
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="min-w-0 flex-1 truncate px-1 text-lg font-semibold tracking-[-0.02em] text-foreground">
              {TITULOS[tela]}
            </h1>
          </>
        )}
      </div>
    </header>
  );
}
