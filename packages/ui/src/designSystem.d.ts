/**
 * The design system's tokens and components sheets, imported for their side effect in `ui/styles/sheets.ts` (ATLAS-519,
 * ATLAS-522).
 *
 * `noUncheckedSideEffectImports` is on, and Vite's client types only declare `*.css` — a pattern this package subpath
 * does not end with (`./css`, and the bare package name, each mapped to a `.css` file by the package's `exports`).
 * Declared here, by name, rather than by turning the guard off — the Cartographer's `ui/designSystem.d.ts`, same
 * reason.
 */
declare module '@fubaritico/tokens/css' {}
declare module '@fubaritico/styles' {}
