const PALETA_AVATAR = [
  "bg-avatar-0 text-white",
  "bg-avatar-1 text-white",
  "bg-avatar-2 text-white",
  "bg-avatar-3 text-white",
  "bg-avatar-4 text-white",
  "bg-avatar-5 text-white",
  "bg-avatar-6 text-white",
] as const;

export function extrairIniciais(nome: string): string {
  const limpo = nome.trim();
  if (!limpo || limpo === "…" || limpo === "...") return "…";
  const partes = limpo.split(/\s+/).filter((p) => p.length > 0);
  if (partes.length === 0) return "…";
  if (partes.length === 1) {
    return Array.from(partes[0]).slice(0, 2).join("").toUpperCase();
  }
  const primeira = Array.from(partes[0])[0] ?? "";
  const ultima = Array.from(partes[partes.length - 1])[0] ?? "";
  return `${primeira}${ultima}`.toUpperCase();
}

export function escolherClasseCorAvatar(semente: string): string {
  let hash = 0;
  for (let i = 0; i < semente.length; i++) {
    hash = (hash * 31 + semente.charCodeAt(i)) | 0;
  }
  const indice = Math.abs(hash) % PALETA_AVATAR.length;
  return PALETA_AVATAR[indice];
}

interface AvatarIniciaisProps {
  nome: string;
  semente?: string;
  tamanho?: "sm" | "feed" | "md" | "lg";
}

export function AvatarIniciais({
  nome,
  semente,
  tamanho = "md",
}: AvatarIniciaisProps) {
  const iniciais = extrairIniciais(nome);
  const corClasse = escolherClasseCorAvatar(semente || nome || "…");
  const dimensaoClasse =
    tamanho === "sm"
      ? "h-8 w-8 text-xs"
      : tamanho === "feed"
        ? "h-9 w-9 text-xs"
        : tamanho === "lg"
          ? "h-14 w-14 text-lg"
          : "h-10 w-10 text-xs";

  return (
    <div
      aria-hidden="true"
      data-testid="avatar-iniciais"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold shadow-xs select-none ${dimensaoClasse} ${corClasse}`}
    >
      {iniciais}
    </div>
  );
}
