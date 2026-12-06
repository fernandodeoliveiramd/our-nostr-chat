import { useState } from "react";
import { useContaStore } from "../stores/conta";

export async function copiarTextoParaAreaDeTransferencia(
  texto: string,
): Promise<boolean> {
  if (!texto) return false;
  try {
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // Continua para fallback manual abaixo
  }

  if (typeof document === "undefined") return false;
  try {
    const campo = document.createElement("textarea");
    campo.value = texto;
    campo.setAttribute("readonly", "");
    campo.style.position = "fixed";
    campo.style.opacity = "0";
    document.body.appendChild(campo);
    campo.select();
    const copiado = document.execCommand("copy");
    document.body.removeChild(campo);
    return copiado;
  } catch {
    return false;
  }
}

interface IdentificadorContaProps {
  centralizado?: boolean;
}

export function IdentificadorConta({
  centralizado = false,
}: IdentificadorContaProps) {
  const pubkey = useContaStore((s) => s.pubkey);
  const [copiado, setCopiado] = useState(false);

  if (!pubkey) return null;

  const aoCopiar = async () => {
    const ok = await copiarTextoParaAreaDeTransferencia(pubkey);
    if (ok) {
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    }
  };

  return (
    <div
      className={`rounded-xl border border-border/60 bg-muted/40 p-3 text-xs text-muted-foreground ${
        centralizado ? "text-left" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-muted-foreground">
          Identificador da conta
        </span>
        <button
          type="button"
          onClick={() => void aoCopiar()}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-secondary px-3 text-xs font-medium text-secondary-foreground transition-colors hover:opacity-90"
        >
          {copiado ? "Copiado" : "Copiar"}
        </button>
      </div>
      <p
        data-testid="identificador-conta-valor"
        className="mt-1 break-all font-mono text-2xs leading-relaxed text-foreground/80 select-all"
      >
        {pubkey}
      </p>
    </div>
  );
}
