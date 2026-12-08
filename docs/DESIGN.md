# Design system

GhostApply is a workspace you look at every day, so the interface aims for calm, editorial
clarity rather than dashboard maximalism. The rules below are the contract for new screens.

## Direction

|                   |                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------ |
| **Mood**          | Warm paper, near-black ink, one lime signal. Swiss grid discipline with a literary serif.        |
| **Density**       | Comfortable, not airy. Tables and boards stay scannable; marketing sections get room to breathe. |
| **Motion**        | 200–500 ms, ease-out, only for entry and state change. Nothing loops except a status pulse.      |
| **Tone of voice** | Direct, specific, never hyped. "Draft ready for review", not "AI magic".                         |

## Typography

| Role         | Family                              | Usage                                                                                                   |
| ------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Display      | **Instrument Serif** (local, OFL)   | Page titles, marketing headlines, large numbers. Italic is used as a second voice, never for body text. |
| UI / body    | **Geist Sans** (local package, OFL) | Everything interactive. `font-feature-settings: 'rlig' 1, 'calt' 1`.                                    |
| Label / data | **Geist Mono**                      | Eyebrows, table headers, timestamps, scores. Uppercase at 9–11 px with `0.12–0.18em` tracking.          |

Display sizes: `text-4xl`/`text-5xl` desktop, `text-4xl` mobile, `leading-[0.92–1.02]`,
`tracking-tightest` (−0.045em). Never set a serif paragraph wider than ~34 rem.

## Colour

All colour is expressed as HSL custom properties in `app/app/globals.css`, consumed through
Tailwind tokens. Components never hard-code a hex value except the two chart series.

| Token             | Light          | Dark             | Used for                       |
| ----------------- | -------------- | ---------------- | ------------------------------ |
| `--background`    | warm off-white | near-black green | Page canvas                    |
| `--foreground`    | ink            | warm white       | Primary text                   |
| `--card`          | white          | charcoal         | Surfaces                       |
| `--muted`         | warm grey      | deep grey        | Quiet fills, skeletons         |
| `--accent`        | pale lime      | deep olive       | Selected rows, highlights      |
| `--accent-strong` | signal green   | bright lime      | Primary CTAs, progress, checks |
| `--destructive`   | rose           | rose             | Irreversible actions only      |

One accent per screen. If everything is highlighted, nothing is.

## Shape and depth

- Buttons are pills (`rounded-full`); inputs, cards and panels are `rounded-xl`–`rounded-2xl`.
- Borders are hairlines at 70–80% opacity. Shadows are soft and low-contrast: `shadow-soft`,
  `shadow-lift`. No coloured glows on content.
- Grids are separated by 1 px gaps over a border-coloured background, not by heavy dividers.
- Mono eyebrows label every section. Numbers use `tabular-nums`.

## Components

- `Button` — `default` (ink), `accent` (one per view), `secondary`, `outline`, `ghost`,
  `destructive`, `link`. Sizes `sm` (8), `default` (10), `lg` (12).
- `Badge` — status only, never decoration. Tones: `default`, `success`, `info`, `warning`,
  `danger`, `outline`, `accent`.
- `Card` — a surface, not a container for everything. Prefer one card per idea.
- Empty states always explain the next action; they are not illustrations.
- Tables use mono uppercase headers, 14 px rows, and right-aligned numeric columns.

## Accessibility

- Body text meets WCAG AA on both themes; muted text is never used for essential instructions.
- Every interactive element has a visible `focus-visible` ring (`--ring`) and a ≥ 40 px target.
- Status is conveyed by text as well as colour.
- `prefers-reduced-motion` disables all animation and smooth scrolling.
- The theme script runs before paint and respects `prefers-color-scheme` until the user chooses.

## Assets

- `app/app/fonts/instrument-serif-*.woff2` — Instrument Serif, SIL Open Font License 1.1.
- Geist Sans/Mono are bundled through the `geist` npm package (SIL Open Font License 1.1).
- Icons: [Lucide](https://lucide.dev), ISC licence.
- Screenshots in `docs/screenshots/` are generated from seeded demo data at 1440 px wide.
