/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RELAY_URL: string;
  readonly VITE_ADMIN_PUBKEY: string;
  readonly VITE_PREVIEW_URL: string;
  readonly VITE_INVITE_CODE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
