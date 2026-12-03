// Ustawiana w next.config.ts z package.json aplikacji (ADR 006), także w `pnpm dev`.
// `dev` to tylko zapas na wypadek, gdyby config jej nie ustawił.
export const APP_VERSION = process.env.APP_VERSION ?? "dev";
