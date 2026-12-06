import { useEffect, useMemo } from "react";
import { ehContaAdmin, useContaStore } from "../stores/conta";
import { useNavegacaoStore } from "../stores/navegacao";
import { usePedidosStore } from "../stores/pedidos";

/**
 * Aviso para o administrador no feed: "N pedidos para entrar no grupo".
 * Carrega os pedidos em segundo plano e falha em silêncio (o aviso só não aparece).
 */
export function AvisoPedidos() {
  const pubkey = useContaStore((s) => s.pubkey);
  const ehAdmin = ehContaAdmin(pubkey);
  const irPara = useNavegacaoStore((s) => s.irPara);

  const carregar = usePedidosStore((s) => s.carregar);
  const iniciarAssinatura = usePedidosStore((s) => s.iniciarAssinatura);
  const todosPedidos = usePedidosStore((s) => s.todosPedidos);
  const membros = usePedidosStore((s) => s.membros);
  const ignorados = usePedidosStore((s) => s.ignorados);
  const obterPedidosPendentes = usePedidosStore((s) => s.obterPedidosPendentes);

  useEffect(() => {
    if (!ehAdmin) return;
    let fechar: (() => void) | undefined;
    try {
      void carregar().catch(() => undefined);
      fechar = iniciarAssinatura();
    } catch {
      // Sem conexão agora: o aviso simplesmente não aparece
    }
    return () => {
      try {
        fechar?.();
      } catch {
        // Ignorado
      }
    };
  }, [ehAdmin, carregar, iniciarAssinatura]);

  const total = useMemo(
    () => obterPedidosPendentes().length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [obterPedidosPendentes, todosPedidos, membros, ignorados],
  );

  if (!ehAdmin || total === 0) return null;

  return (
    <button
      type="button"
      data-testid="aviso-pedidos"
      onClick={() => irPara("pedidos")}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-left text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-secondary"
    >
      <span className="flex items-center gap-2.5">
        <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-2xs font-bold leading-none text-primary-foreground">
          {total}
        </span>
        <span>
          {total === 1
            ? "1 pedido para entrar no grupo"
            : `${total} pedidos para entrar no grupo`}
        </span>
      </span>
      <span aria-hidden="true" className="text-muted-foreground">
        ›
      </span>
    </button>
  );
}
