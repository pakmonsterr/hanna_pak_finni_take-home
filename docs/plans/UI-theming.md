# UI Theming

_Last updated: 2026-12-13_

**Status: spec decided, not yet built.** This replaces Mantine's default look with Fakey's own theme. Everything is applied through Mantine's theme (`createTheme` in `web/src/theme.ts`) and the status map in `web/src/status.ts`, so the choices live in one place instead of being scattered across components. Once built, the rules below move to `docs/live/design-standards.md` and this file moves to `docs/implemented/`.

## Direction

Approachable but professional, inspired by Hers and Mangomint (see their screens on Refero). The things that make the theme its own:

- A warm off-white page, with white cards and table on top, separated by hairline borders instead of shadows.
- A characterful heading font paired with a friendly, readable body font.
- One dark, neutral action color, so the main action never looks like a status badge.
- Soft status colors that follow the patient lifecycle.

Things to avoid: gradients, glows, glassmorphism, heavy drop shadows, emoji, an icon on every label, and Mantine's default blue.

## Typography

| Role | Font | Use |
|---|---|---|
| Headings | **Bricolage Grotesque**, weight 600 | The "Fakey" title, section and drawer headings, the Patient Count number |
| Body | **Figtree**, weights 400, 500 and 600 | Everything else: table, forms, buttons, labels, toasts |

- Both are free (SIL Open Font License) and **self-hosted** through Fontsource npm packages, bundled with the app. No requests go to Google Fonts, which keeps patient pages free of third-party requests.
- **Numbers use lining, tabular figures** (`font-variant-numeric: lining-nums tabular-nums`) in the table, the count and the drawer, so dates and ZIP codes line up in columns and every digit has the same height.
- **Type scale:** title 30px, the Patient Count 30px, drawer and section headings 20px, body and table text 14px, small labels and badges 12px. Line height is 1.5 for body text.

## Color

All values were checked against WCAG AA: 4.5:1 for text, 3:1 for large text and non-text UI.

### Neutrals and action

| Token | Value | Use | Contrast |
|---|---|---|---|
| Page | `#FAF9F7` | Page background (warm off-white) | |
| Surface | `#FFFFFF` | Cards, table, drawer, inputs | |
| Border | `#E8E5EE` | Card, table and input borders | |
| Row divider | `#EEEBF2` | Lines between table rows | |
| Text | `#24212D` | Body text | 15:1 on the page |
| Text, secondary | `#5F5B6B` | Labels, column headers, hints | 6.2:1 on the page |
| **Ink (primary action)** | `#3A3547` | Filled buttons such as Add patient and Save, with white text | 11.8:1 |
| Focus ring | `#5546B8` | Keyboard focus outline on every control | 6.1:1 on the page |

### Statuses

Statuses follow the patient lifecycle: Inquiry is new and pending, Onboarding is in progress, Active is healthy, and Churned has faded out. Badges use a soft fill with dark text in the same hue. The donut uses a deeper shade of each, because the soft fills are too pale to see as chart slices.

| Status | Badge fill | Badge text | Badge contrast | Donut slice |
|---|---|---|---|---|
| Inquiry | `#FFEB8F` | `#5C4A00` | 7.2:1 | `#F2D65C` |
| Onboarding | `#CFC5FF` | `#2B2170` | 8.4:1 | `#B4A8F5` |
| Active | `#A8D3D6` | `#174A4F` | 6.1:1 | `#4F9AA2` |
| Churned | `#D8D5DF` | `#3D3A48` | 7.6:1 | `#9E99AA` |

- Color is never the only signal. Every badge shows its label, and the donut's legend shows each status name and count as text. That's also why the paler donut slices are acceptable.
- **Danger and errors** (Delete, error alerts, field errors) keep Mantine's red, at a shade that passes AA. **Warnings** (the possible-duplicate alert) keep Mantine's yellow, with dark text.

## Layout, shape and depth

- **Light mode only.** Dark mode is out of scope.
- **Corner radius:** 8px for buttons, inputs, cards and the drawer edge; 6px for badges.
- **Depth:** hairline borders separate cards and the table from the page. The only shadow is on the drawer, because it floats above the page.
- **Table density:** compact, with 14px text and about 40px rows, so more patients fit on screen. The row hover is a faint warm tint (`#F6F4F9`), which shows rows are clickable.
- **Page width:** full width with side padding, because the table has 10 columns. The layout stays desktop-first, following the existing assumption.
- **Icons:** Tabler Icons (Mantine's set), used only where they help scanning: search, sort arrows, close and the row actions.
- **Motion:** Mantine's default drawer and toast transitions, turned off when the operating system's "reduce motion" setting is on.

## Implementation

1. **Fonts:** add the Fontsource packages for Bricolage Grotesque and Figtree to `web/`, and import them in `main.tsx`. Check the exact package names and their variable-font versions on npm first.
2. **Theme (`web/src/theme.ts`):**
   - `fontFamily` is Figtree, and `headings.fontFamily` is Bricolage Grotesque at weight 600.
   - Add a custom 10-shade `ink` color with `#3A3547` as the filled shade, and make it `primaryColor`.
   - Set the radius default to 8px.
   - Through the CSS variables resolver: the page background, the body and secondary text colors, the border color and the focus ring color.
   - Remove the contrast patches that the new colors make unnecessary.
3. **Statuses (`web/src/status.ts`, `StatusBadge.tsx`, `Overview.tsx`):** replace the placeholder Mantine color names with an explicit map of fill, text and slice colors per status, from the table above. Badges and the donut both read from it.
4. **Components:** white cards and table with the border token on the page background, tabular figures in the table and count, the compact row height and the row hover tint.
5. **Checks:**
   - `npm run check` passes.
   - The Playwright test with axe passes with zero contrast violations.
   - An agent browser check covers the page, the table and the drawer.
6. **🧑 HUMAN CHECK:** look at the restyled app locally. Then `npm run deploy:web` deploys it; this is a frontend-only change.
7. **Docs:** write these rules into `docs/live/design-standards.md`, and move this file to `docs/implemented/`.
