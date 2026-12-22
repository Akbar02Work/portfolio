/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SENTRY_DSN?: string;
  /** Production/local URL of Signal Lab, the previous Creative */
  readonly VITE_SIGNAL_LAB_URL?: string;
}
