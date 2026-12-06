import { useState } from "react";
import type { CartaoLink } from "../nostr/links";

interface CartaoLinkPublicacaoProps {
  cartao: CartaoLink;
}

/**
 * Cartão de link (IDENTIDADE.md §6.3):
 * - Com capa (YouTube): imagem 16:9 dentro de container próprio `overflow-hidden`
 *   para não cortar o anel `:focus-visible`, sombra `--shadow-card`.
 * - Sem capa (Instagram e outros): cartão em `--card` com filete esquerdo de 3 px `--primary` (Flúor).
 */
export function CartaoLinkPublicacao({ cartao }: CartaoLinkPublicacaoProps) {
  const [capaFalhou, setCapaFalhou] = useState(false);
  const comCapa = Boolean(cartao.imagem) && !capaFalhou;
  const ehInstagram = cartao.dominio === "instagram.com";

  if (comCapa) {
    return (
      <a
        href={cartao.url}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="cartao-link-capa"
        className="mt-3 block rounded-xl border border-border bg-card shadow-card transition-colors hover:border-input"
      >
        <div className="relative aspect-video w-full overflow-hidden rounded-t-xl bg-muted">
          <img
            src={cartao.imagem ?? undefined}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setCapaFalhou(true)}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="p-3">
          <p className="truncate text-xs font-medium text-muted-foreground">
            {cartao.dominio}
          </p>
          {cartao.titulo && (
            <p className="mt-0.5 line-clamp-2 text-sm font-semibold leading-5 text-foreground">
              {cartao.titulo}
            </p>
          )}
        </div>
      </a>
    );
  }

  return (
    <a
      href={cartao.url}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="cartao-link-generico"
      className="mt-3 flex min-h-14 items-center gap-3 rounded-r-xl border border-border border-l-[3px] border-l-primary bg-card py-2.5 pl-3 pr-3.5 shadow-card transition-colors hover:border-input hover:border-l-primary"
    >
      {ehInstagram && (
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0 text-muted-foreground"
        >
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      )}
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">
          {cartao.dominio}
        </p>
        <p className="line-clamp-2 break-all text-sm font-medium text-foreground">
          {cartao.titulo ?? cartao.url}
        </p>
      </div>
    </a>
  );
}
