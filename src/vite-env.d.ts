/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SENTRY_DSN?: string;
  /** Production/local URL of the Creative (wow) portfolio */
  readonly VITE_CREATIVE_URL?: string;
}
