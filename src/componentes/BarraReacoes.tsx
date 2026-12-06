import { useEffect, useState } from "react";
import { EMOJIS_REACAO, type EmojiReacao } from "../nostr";

interface BarraReacoesProps {
  contagens: Record<EmojiReacao, number>;
  minhaReacao: EmojiReacao | null;
  bloqueada: boolean;
  aoAlternar: (emoji: EmojiReacao) => void;
}

/**
 * Barra de reações compacta (IDENTIDADE.md §6.4):
 * - Estado quieto em 1 linha: botão "Reagir" + apenas as pílulas que já têm contagem.
 * - Tocar em "Reagir" abre as 5 opções (44x44 cada) numa segunda linha.
 * - Reação ativa usa fundo flúor suave (`.bg-reacao-ativa`) e texto `--accent`.
 */
export function BarraReacoes({
  contagens,
  minhaReacao,
  bloqueada,
  aoAlternar,
}: BarraReacoesProps) {
  const [seletorAberto, setSeletorAberto] = useState(false);

  useEffect(() => {
    if (!seletorAberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSeletorAberto(false);
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [seletorAberto]);

  const comContagem = EMOJIS_REACAO.filter((emoji) => contagens[emoji] > 0);

  return (
    <div className="space-y-2">
      <div
        role="group"
        aria-label="Reações"
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          data-testid="botao-abrir-reacoes"
          aria-expanded={seletorAberto}
          disabled={bloqueada}
          onClick={() => setSeletorAberto((v) => !v)}
          className={`inline-flex min-h-11 select-none items-center justify-center rounded-full px-3.5 text-xs font-medium transition-colors disabled:opacity-40 ${
            seletorAberto
              ? "bg-reacao-ativa font-semibold text-accent"
              : "bg-secondary text-secondary-foreground hover:bg-muted"
          }`}
        >
          Reagir
        </button>

        {comContagem.map((emoji) => {
          const ativa = minhaReacao === emoji;
          const total = contagens[emoji];
          return (
            <button
              key={emoji}
              type="button"
              data-testid="botao-reacao"
              aria-pressed={ativa}
              aria-label={`Reagir com ${emoji}, ${total}`}
              disabled={bloqueada}
              onClick={() => aoAlternar(emoji)}
              className={`inline-flex min-h-11 min-w-11 select-none items-center justify-center gap-1 rounded-full px-2.5 text-xs leading-none transition-colors disabled:opacity-40 ${
                ativa
                  ? "bg-reacao-ativa font-semibold text-accent"
                  : "bg-secondary text-foreground hover:bg-muted"
              }`}
            >
              <span aria-hidden="true" className="text-base">
                {emoji}
              </span>
              <span>{total}</span>
            </button>
          );
        })}
      </div>

      {seletorAberto && (
        <div
          role="group"
          aria-label="Escolher reação"
          className="flex items-center gap-1.5"
        >
          {EMOJIS_REACAO.map((emoji) => {
            const ativa = minhaReacao === emoji;
            const total = contagens[emoji];
            return (
              <button
                key={emoji}
                type="button"
                data-testid="opcao-reacao"
                aria-pressed={ativa}
                aria-label={`Reagir com ${emoji}${total > 0 ? `, ${total}` : ""}`}
                disabled={bloqueada}
                onClick={() => {
                  setSeletorAberto(false);
                  aoAlternar(emoji);
                }}
                className={`inline-flex h-11 w-11 select-none items-center justify-center rounded-full text-lg leading-none transition-transform active:scale-95 disabled:opacity-40 ${
                  ativa
                    ? "bg-reacao-ativa text-accent"
                    : "bg-secondary hover:bg-muted"
                }`}
              >
                <span aria-hidden="true">{emoji}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
