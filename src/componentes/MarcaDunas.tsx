interface MarcaDunasProps {
  tamanho?: 28 | 64;
  className?: string;
}

/**
 * Símbolo geométrico da Identidade Flúor (IDENTIDADE.md §4):
 * bolha de conversa em #121217 sobre campo rosa-flúor #FF4278.
 */
export function MarcaDunas({ tamanho = 28, className = "" }: MarcaDunasProps) {
  const raio = tamanho === 64 ? "rounded-2xl shadow-welcome" : "rounded-lg";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 108 108"
      width={tamanho}
      height={tamanho}
      aria-hidden="true"
      className={`shrink-0 ${raio} ${className}`}
    >
      <rect width="108" height="108" fill="#FF4278" />
      <path
        fill="#121217"
        d="M26 22h52a14 14 0 0 1 14 14v24a14 14 0 0 1-14 14H52l-16 20 4-20H26a14 14 0 0 1-14-14V36a14 14 0 0 1 14-14z"
      />
    </svg>
  );
}
