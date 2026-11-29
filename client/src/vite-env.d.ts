/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Force the landing page's Christmas mode: "on" or "off". */
  readonly VITE_FORCE_CHRISTMAS?: "on" | "off" | "";
}
