import { useEffect, useId, useRef, useState } from "react";

interface MenuApagarProps {
  /** Pergunta da confirmação, por exemplo "Apagar esta publicação?". */
  pergunta: string;
  aoApagar: () => void;
}

/**
 * Botão "⋯" que abre um menu com "Apagar" e, ao escolher, pede confirmação.
 * O menu fecha com toque fora e com Esc.
 */
export function MenuApagar({ pergunta, aoApagar }: MenuApagarProps) {
  const [aberto, setAberto] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const raizRef = useRef<HTMLDivElement | null>(null);
  const botaoRef = useRef<HTMLButtonElement | null>(null);
  const itemRef = useRef<HTMLButtonElement | null>(null);
  const cancelarRef = useRef<HTMLButtonElement | null>(null);
  const idTitulo = useId();

  useEffect(() => {
    if (!aberto) return;
    itemRef.current?.focus();
    const aoTocarFora = (e: PointerEvent) => {
      if (!raizRef.current?.contains(e.target as Node)) setAberto(false);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        botaoRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", aoTocarFora);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("pointerdown", aoTocarFora);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [aberto]);

  useEffect(() => {
    if (!confirmando) return;
    cancelarRef.current?.focus();
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setConfirmando(false);
        botaoRef.current?.focus();
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [confirmando]);

  return (
    <div ref={raizRef} className="relative -mr-2 shrink-0">
      <button
        ref={botaoRef}
        type="button"
        aria-label="Mais opções"
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full text-xl leading-none text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <span aria-hidden="true">⋯</span>
      </button>

      {aberto && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-1 min-w-36 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-popover"
        >
          <button
            ref={itemRef}
            type="button"
            role="menuitem"
            onClick={() => {
              setAberto(false);
              setConfirmando(true);
            }}
            className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm font-medium text-destructive hover:bg-destructive/10"
          >
            Apagar
          </button>
        </div>
      )}

      {confirmando && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 px-5"
          onClick={() => setConfirmando(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={idTitulo}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-popover"
          >
            <h2 id={idTitulo} className="text-lg font-semibold text-foreground">
              {pergunta}
            </h2>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmando(false);
                  aoApagar();
                }}
                className="min-h-11 rounded-xl bg-destructive px-4 text-sm font-medium text-destructive-foreground"
              >
                Apagar
              </button>
              <button
                ref={cancelarRef}
                type="button"
                onClick={() => setConfirmando(false)}
                className="min-h-11 rounded-xl px-4 text-sm text-muted-foreground hover:bg-muted"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
