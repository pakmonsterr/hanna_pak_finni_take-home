# Design Standards

_Last updated: 2026-12-13_

Site-wide design rules: typography, color, spacing, components and states. Every UI change must follow these rules. They come from the theming spec (`docs/implemented/UI-theming.md`), plus the decisions made while building it, which are marked _(as built)_.

**Where they live in code:**
- `web/src/theme.ts`: the Mantine theme (`createTheme`), the CSS variables resolver and the `COLORS` tokens.
- `web/src/theme.css`: the global rules the theme object can't express (page background, focus ring, input borders).
- `web/src/status.ts`: the status color map.

Components read colors from these files; never hard-code a hex value in a component.

## Direction

Approachable but professional. A warm off-white page, with white cards and table separated by hairline borders instead of shadows. A characterful heading font with a friendly body font. One dark, neutral action color, so the main action never looks like a status badge. Soft status colors that follow the patient lifecycle.

**Avoid:** gradients, glows, glassmorphism, heavy drop shadows, emoji, an icon on every label, and Mantine's default blue.

## Typography

| Role | Font | Use |
|---|---|---|
| Headings | **Bricolage Grotesque**, weight 600 | The "Fakey" title, the drawer title and section headings (e.g. History), the Patient Count number |
| Body | **Figtree**, weights 400, 500 and 600 | Everything else: table, forms, buttons, labels, toasts |

- Both are self-hosted from the Fontsource variable-font packages (`@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/figtree`), imported in `web/src/main.tsx` and bundled with the app. The site makes no requests to Google Fonts or any other third party.
- **Numbers** use lining, tabular figures (`font-variant-numeric: lining-nums tabular-nums`, the `TABULAR_NUMS` constant) in the table, the Patient Count, the legend counts and the drawer.
- **Type scale:**

  | Text | Size |
  |---|---|
  | Title ("Fakey", `h1`) | 30px |
  | Patient Count | 30px |
  | Drawer title, section headings (`h2`, `h3`) | 20px |
  | Body and table text (Mantine `sm` and `md`) | 14px |
  | Small labels, field errors, badges (`xs`) | 12px |

- Line height is 1.5 for body text.
- Badges keep Mantine's uppercase label style _(as built)_.

## Color

Every text color meets WCAG AA (4.5:1, or 3:1 for large text), and so do non-text UI parts (3:1). The ratios below were checked.

### Neutrals and action

| Token (`COLORS`) | Value | Use | Contrast |
|---|---|---|---|
| `page` | `#FAF9F7` | Page background (`<body>`) | |
| `surface` | `#FFFFFF` | Cards, table, drawer, inputs (Mantine's `--mantine-color-body`) | |
| `border` | `#E8E5EE` | Card, table and default-button borders | |
| `rowDivider` | `#EEEBF2` | Lines between table rows | |
| `rowHover` | `#F6F4F9` | Table row hover | |
| `text` | `#24212D` | Body text; also Mantine's "black" | 15:1 on the page |
| `textSecondary` | `#5F5B6B` | Labels, column headers, hints (Mantine's "dimmed") and input borders _(as built)_ | 6.3:1 on the page |
| `ink` | `#3A3547` | Primary action: filled buttons (Add patient, Save), the current page in the pagination and the selected calendar day, with white text | 11.8:1 |
| `focusRing` | `#5546B8` | Keyboard focus outline on every control, and a focused input's border _(as built)_ | 6.8:1 on the page |
| `success` | `#4F9AA2` | The bar on success toasts ("Patient saved", "Patient deleted"); the Active status teal _(as built)_ | 3.2:1 on white (non-text) |

**`ink` as a Mantine color:** it's a custom 10-shade color and the theme's `primaryColor`. Shade 8 is `#3A3547`, the filled shade (`primaryShade: 8`), and shade 9 (`#2A2634`) is its hover. Shades 0–7 are tints of the same hue for Mantine's light and subtle variants _(as built)_.

**Input borders** use `textSecondary`, not `border`. `border` is only 1.2:1 on white, too faint for the edge of a form field, which needs 3:1 _(as built)_.

### Statuses

Statuses follow the patient lifecycle: Inquiry is new and pending, Onboarding is in progress, Active is healthy and Churned has faded out. Badges have a soft fill with dark text in the same hue. The donut and its legend dots use a deeper shade, because the fills are too pale for chart slices.

| Status | Badge fill | Badge text | Badge contrast | Donut slice |
|---|---|---|---|---|
| Inquiry | `#FFEB8F` | `#5C4A00` | 7.2:1 | `#F2D65C` |
| Onboarding | `#CFC5FF` | `#2B2170` | 8.4:1 | `#B4A8F5` |
| Active | `#A8D3D6` | `#174A4F` | 6.1:1 | `#4F9AA2` |
| Churned | `#D8D5DF` | `#3D3A48` | 7.6:1 | `#9E99AA` |

- `STATUS_COLORS` in `status.ts` holds `fill`, `text` and `slice` for each status. Badges (`StatusBadge.tsx`) and the donut (`Overview.tsx`) both read from it.
- Color is never the only signal. Every badge shows its label, and the legend shows each status name and count as text. That's why the paler slices are acceptable.
- The legend dots are small circles, not "●" text characters, so the pale slice colors are never used for text _(as built)_.

### Danger, errors and warnings

- **Danger and errors** use Mantine's red at shade 8 (`#E03131`), where white text passes AA (4.5:1). This covers the filled Delete and Discard buttons, field errors (`--mantine-color-error`), inline error text and error toasts. The light Delete button and the red alerts use Mantine's light variant, with red.9 text on the red tint (4.5:1).
- **Warnings** (the possible-duplicate alert) keep Mantine's yellow, with dark text (`text`). Yellow's own title color is only 2.7:1 on its tint _(as built)_.

### The calendar

The date of birth calendar marks no weekend days (`weekendDays: []` on `DateInput`), so every day is the text color. Mantine's default red weekends are 3.3:1 on white, and a red weekend means nothing for a birth date _(as built)_.

## Layout, shape and depth

- **Light mode only.** Dark mode is out of scope.
- **Corner radius:** 8px (Mantine `md`, the default radius) for buttons, inputs, cards, the table and the drawer's left edge. 6px for badges.
- **Depth:** hairline borders separate cards and the table from the page. The drawer has Mantine's default shadow because it floats above the page. Modals and toasts keep Mantine's default shadows too _(as built)_.
- **Table density:** compact, with 14px text and about 40px rows (9px vertical cell padding). Column headers use `textSecondary`. Hovering a row shows the `rowHover` tint, which signals that rows are clickable.
- **Page width:** full width with side padding, because the table has 10 columns. Desktop-first.
- **Icons:** only where they help scanning: sort arrows, close buttons and the calendar's arrows.
- **Motion:** Mantine's default drawer and toast transitions. They turn off when the operating system's "reduce motion" setting is on (`respectReducedMotion`).

## Accessibility checks

- The Playwright test (`npm run test:e2e`) runs an axe scan with the drawer open and must report zero violations.
- A new color must be checked for contrast before it's used: 4.5:1 for text, 3:1 for large text and non-text UI.
