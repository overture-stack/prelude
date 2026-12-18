# Stage upgrade: React 19, Next.js 15 and the design system foundation

What changed in this upgrade, what each change broke and how it was fixed, and what to revisit later. The pages router is kept.

## Versions

| | Before | After |
|---|---|---|
| Next.js | 12.1 | 15.5 |
| React, React DOM | 17 | 19 |
| TypeScript | 4.7 | 5.9 |
| Node (Docker image) | 18 | 24 |
| Node (`engines`) | not set | 20.19 or later |
| Emotion | 11.9 | 11.14 |
| next-auth | 4.23 | 4.24 (first v4 release that accepts React 19) |
| ts-patch | 2 | 3 (version 2 does not support TypeScript 5) |
| `@overture-stack/arranger-components` | 3.0.1 | 3.0.1, patched (see below) |
| `@overture-stack/lectern-ui` | 1.0.0 | 1.0.0 (it declares React 19 itself; the old React 17 override is gone) |

New: Tailwind CSS 4.3, shadcn/ui (Button, Card, Dropdown Menu, Sonner), `patch-package`.

Removed: `next-compose-plugins` and `next-transpile-modules` (Next.js 15 has `transpilePackages`), and `react-grid-system`. Stage used only its `Row`, now a plain flex `div` with the same styles. The package is still installed as an Arranger dependency.

## Breaking changes and fixes

**Arranger's components do not load on React 19.** `arranger-components` 3.0.x, and 3.1.0-rc.4, import `recompose`. Its `React.createFactory` calls throw at import on React 19, which removed that function. And its `defaultProps` helper sets defaults on a function component, which React 19 ignores, so Arranger's `Query` never fetched and the facet panel stayed on its spinner. `patches/recompose+0.30.0.patch` gives `recompose` its own `createFactory` and applies `defaultProps` itself. `postinstall` applies it with `patch-package`, and both Dockerfiles copy `patches/` before installing. Arranger's `main` branch has replaced `recompose` (unreleased as of 15 December 2026); remove the patch, `patch-package` and the `postinstall` script once a release has that change.

**`next/link` renders its own `<a>`.** Next.js 13 and later reject a `Link` that wraps an `<a>`, unless given `legacyBehavior`, which Next.js 15.5 deprecates. `InternalLink` (`components/Link.tsx`) now takes the anchor's props itself, and its callers in the navigation bar pass their styles to it. `StyledListInternalLink` (`components/NavBar/styles.tsx`) is the internal version of `StyledListLink`. The documentation sidebar's links pass their styles to `Link` directly.

**React 19 types.** `ReactNodeArray` is gone (`ReactNode` covers arrays), `useRef()` needs an initial value, and a ref created with `useRef<T>(null)` is a `RefObject<T | null>`. `PageLayout`'s `children` is now optional, since the dictionary page renders it empty while the route loads. `npx tsc --noEmit` reports no errors, against 9 before the upgrade (all from TypeScript 4.7 failing to parse a dependency's types). The build still sets `typescript.ignoreBuildErrors`.

**Next.js configuration.**

- The config is a plain object.
- `transpilePackages` replaces `next-transpile-modules`.
- `optimizeFonts` and `experimental.esmExternals` are removed: Next.js 15 dropped the first and warns against the second.
- Production minification is back on. It was off because Next.js 12's Terser could not parse mermaid's class static blocks; Next.js 15 minifies with SWC. Table pages went from 2 MB to 0.9 MB of first-load JavaScript.
- `next-global-css` is still needed: `lectern-ui` imports CSS from inside `node_modules`, which Next.js 15 still rejects without it.

**Node 20.19 or later.** Tailwind's PostCSS plugin loads an ES-module-only dependency with `require()`, which Node supports from 20.19 and 22.12. The Docker image uses Node 24. Older local Node versions fail `npm run build` with `ERR_REQUIRE_ESM`.

## The design system foundation

Stage's colours, radii and spacing now come from the Overture Design System (Figma file `RaY0eGwvJXgIPmUdmz8Juk`), a shadcn/ui kit.

- `design-tokens/export-figma-variables.js` exports the design system's variables to `design-tokens/figma-variables.json`. `npm run tokens` (`design-tokens/generate-tokens.mjs`) generates from them:
  - `styles/design-tokens.css`: CSS variables in shadcn's naming, plus Tailwind's spacing, radii and colours, with Tailwind's default palette removed;
  - `design-tokens/tokens.ts`: the same tokens for code;
  - the colours `theme.config.json` ships.
- A token that aliases another in Figma stays a reference (`--primary: var(--surface-action)`), so overriding one token reaches every token built on it.
- `styles/globals.css` loads Tailwind without its base reset (preflight), so Emotion's and Arranger's styling is unchanged. The parts of the reset that shadcn components rely on apply only to elements marked `data-slot`, which every shadcn component sets.
- The Emotion theme (`components/theme/colors.ts`) keeps Stage's colour names, each mapped to a design token. Its values stay concrete colours, not `var(--...)`. Stage appends hex alpha to some colours, and Arranger passes some through the `color` library, so neither can use a CSS variable.
- `theme.config.json`'s `colors` override tokens by name (`primary`, `primary-11`, `text-headings`, ...). `components/Root.tsx` writes the overrides as CSS variables for Tailwind and shadcn, and the Emotion theme is built from the same values. Stage's older names (`primary_dark`, ...) still override that colour in the Emotion theme only. Values must be hex, as before; anything else is ignored.
- `tests/designTokens.test.ts` covers token resolution, overrides, the Emotion mapping and that the generated files are current.

### The navigation bar, fonts, Code Connect and dark mode

- **The top navigation bar follows the CRE mocks' Main Nav** (Figma CRE file `RLR0vhVYmO8kgqk55MaJx7`, Local components, `497:20572`): a 70px white bar with a bottom border, the logo 51px before the menu, and each menu item in 16px regular text (the mock's is 18px semibold) with an 8px radius, filled with `primary-3` when it is the current section or its menu is open (`navItemStyles` in `components/NavBar/styles.tsx`). Stage keeps its own logo, lab name and menu items. The data pages keep their original layout: Arranger's tables and filters take the design system's colours through Stage's colour names only.
- **The Emotion theme gives the design system by name.** `theme.tokens` holds every token, overrides applied; `theme.radii` and `theme.shadows` hold the radii and the "Box Shadow" effect styles, now part of the Figma export. New code should use these rather than Stage's older colour names.
- **Fonts are the design system's:** Open Sans for text and Lato for headings (`theme.typography.heading`). `theme.config.json`'s `fonts` has `base` and `heading`, and `components/Root.tsx` sets both CSS variables and the body font.
- **Code Connect templates** for Button, Card, Dropdown Menu and Sonner are in `components/ui/*.figma.ts`, configured by `figma.config.json`, and not yet published. Publishing them (`npx figma connect publish`) needs edit access to the design system's library and a Figma Organization or Enterprise plan. `tsconfig.json` excludes `*.figma.ts`, which import Figma's `figma` module.
- **Dark mode is on hold** until the design system has a branded dark palette: its dark values cover only the semantic tokens, with shadcn's stock neutrals. `styles/design-tokens.css` already has a `.dark` block from them, unused.

### Changes a deployer may notice

- The primary colour is the design system's blue (#007AB3), not navy (#113052).
- Text is in Open Sans, and headings in Lato.
- A `theme.config.json` written for the old palette still works, but its `primary` and `secondary` keys now name design tokens. `secondary` is now the design system's light secondary surface, no longer Stage's link blue.
- The shipped `theme.config.json` lists the semantic tokens with their values. A token listed there is fixed at that value: it no longer follows the scale step it is built on. Remove it from the file to let it follow.

## Revisit later

- **Next.js 16** removes `publicRuntimeConfig` and `next/config`, which Stage uses for every `NEXT_PUBLIC_*` setting, read at runtime.
- **The Babel configuration** turns off Next.js's SWC compiler. Emotion is the only reason for it; Next.js's `compiler.emotion` option and the `jsxImportSource` already set in `tsconfig.json` would replace it.
- **Unused dependencies**, which Stage's source never imports: `react-tippy`, `react-modal`, `react-loading-skeleton`, `@tanstack/react-table`, `react-syntax-highlighter`, `jwt-decode`, `@elastic/elasticsearch`, `pg`, `@overture-stack/sqon-builder`. Some may be imported from outside the scanned folders or loaded at runtime; check before removing.
- **Jest 27** runs the tests; it is old, but works.
- **Arranger's range filter theme key.** Arranger's types call it `Aggregations.RangeAggs`, but its `RangeAgg` component reads `Aggregations.RangeAgg`, so the range filter settings in `facetsTheme.ts` have no effect.
