import { CONFIG } from "../config";

/** `true` quando o administrador não está configurado com uma pubkey hexadecimal válida de 64 caracteres. */
export function adminNaoConfigurado(pubkey: string): boolean {
  const limpo = pubkey.trim().toLowerCase();
  return !/^[0-9a-f]{64}$/.test(limpo) || /^0{64}$/.test(limpo);
}

/** Aviso exibido somente em desenvolvimento (`import.meta.env.DEV`). */
export function BannerAdminNaoConfigurado() {
  if (!import.meta.env.DEV || !adminNaoConfigurado(CONFIG.adminPubkey)) {
    return null;
  }
  return (
    <div
      role="alert"
      data-testid="banner-admin-nao-configurado"
      className="border-b border-warning/30 bg-warning-bg px-4 py-2.5 text-center text-sm font-medium text-foreground"
    >
      Administrador não configurado. Veja o README.
    </div>
  );
}
