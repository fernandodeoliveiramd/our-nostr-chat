function normalizarAdminPubkey(valor: string | undefined): string {
  const limpo = (valor || "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(limpo) || /^0{64}$/.test(limpo)) {
    return "";
  }
  return limpo;
}

export const CONFIG = {
  relayUrl:
    import.meta.env.VITE_RELAY_URL || "wss://relay.exemplo.com/",
  adminPubkey: normalizarAdminPubkey(import.meta.env.VITE_ADMIN_PUBKEY),
  previewUrl: (import.meta.env.VITE_PREVIEW_URL || "").trim(),
  codigoConvite: (import.meta.env.VITE_INVITE_CODE || "grupo").trim(),
};

/**
 * Permite sobrescrever a pubkey do administrador em testes automatizados.
 */
export function configurarAdminPubkeyParaTeste(pubkey: string): void {
  CONFIG.adminPubkey = normalizarAdminPubkey(pubkey);
}

/**
 * Permite sobrescrever o código de convite em testes automatizados.
 */
export function configurarCodigoConviteParaTeste(codigo: string): void {
  CONFIG.codigoConvite = codigo.trim();
}

/**
 * Permite sobrescrever a URL do Worker de prévia em testes automatizados.
 */
export function configurarPreviewUrlParaTeste(url: string): void {
  CONFIG.previewUrl = url.trim();
}
