/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional absolute API base URL for production builds; defaults to "/api" (proxied in dev). */
  readonly VITE_API_BASE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
