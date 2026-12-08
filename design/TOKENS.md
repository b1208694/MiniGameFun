# Design tokens (U.4.1)

`src/css/design-tokens.css` is the shared token source. The Portal loads it directly; all seven games load it through `src/games/shared/game-theme.css`.

## Cascade layers

The token source declares `@layer tokens, base, components, utilities` in that order.

| Layer | Contents |
| --- | --- |
| `tokens` | CSS custom properties for the light theme, dark theme, and contrast preferences |
| `base` | Portal reset and user font scale |
| `components` | Portal component and layout rules |
| `utilities` | Hidden state, screen-reader-only text, and reduced motion |

Existing game and theme styles remain unlayered, so their local rules retain their cascade priority. The Portal game card is a `game-card` inline-size container; its compact layout applies below 300px.

## Token groups

- `--ds-*` contains the source palette and semantic colors. The dark theme changes the surface and text values.
- Portal aliases include `--ink`, `--paper`, `--cream`, text colors, shadows, radii, spacing, and font families.
- Game aliases use `--cp-*`; game-specific accents can override `--cp-accent`.
- Juice effects use `--j-*`.
- `--ink-fixed` is intended for text placed on bright accent surfaces.
- Legacy `--bgl-*` and `--fgd-*` aliases support existing game styles. New styles should use semantic tokens.

## Theme and font scale

`src/games/shared/theme-init.js` runs synchronously at the start of the Portal and game document heads. It reads `localStorage.mg_theme` (`auto`, `light`, or `dark`), follows `prefers-color-scheme` in automatic mode, and sets `data-theme`. Font scale uses `mg_font_scale` with values 100, 115, or 130. Same-origin game frames read the shared values and respond to storage changes.

The header and Profile expose the theme choice. Profile also exposes font scale. `prefers-contrast: more` raises text and border contrast.

## Adding a token

1. Add the source value to `--ds-*` and its dark value when needed.
2. Add a semantic alias and use it in components.
3. Check light and dark contrast with `tests/e2e/a11y.spec.mjs`.
