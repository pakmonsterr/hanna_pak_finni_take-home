# UI Theming

_Last updated: 2026-12-12_

**Status: deferred until the base functionality is built.** Everything here is still to decide. Theming is applied through Mantine's theme (`createTheme`), so most choices are made in one place instead of scattered across components. Once decided, the resulting site-wide rules are written to `docs/live/design-standards.md`.

## Typography

- **Font family:** a single clean sans-serif for UI and data (e.g. Inter, Source Sans 3, IBM Plex Sans), or Mantine's default system font stack? One family, used consistently, usually reads more polished than mixing several.
- **Numbers in the table:** use tabular (fixed-width) figures so dates and ZIPs line up in columns?
- **Type scale:** sizes for the "Fakey" title, section headings, the big Patient Count, table text and small labels. Stick to a few steps of one scale rather than ad-hoc sizes.
- **Weights:** which weights to use (e.g. regular for body, semibold for headings and labels)?
- **Base size and line height:** what's comfortable for scanning a dense table?

## Color

- **Primary color:** the brand or accent color used for buttons, links and focus states. Should it nod to Finni's brand, or be distinct for "Fakey"?
- **Neutrals:** grays for backgrounds, borders and secondary text.
- **Status colors:** one color each for Inquiry, Onboarding, Active and Churned, shared by the badges and the donut (see the spec's display section).
  - Do they suggest meaning (e.g. green for Active, red or gray for Churned)?
  - Are they distinguishable for color-blind users? Each badge should also show its text label, so color is never the only signal.
- **Semantic colors:** success, error and warning colors for toasts and form errors.
- **Contrast:** all text meets WCAG AA contrast (4.5:1 for normal text, 3:1 for large text and UI elements).

## Light and dark mode

- Light only, dark only, or both with a toggle (Mantine supports both)?
- If both: follow the operating system setting by default, and remember the user's choice?

## Layout and spacing

- **Spacing scale:** use Mantine's spacing scale consistently instead of one-off margins.
- **Page width:** full width, or a max width centered on the page? A 10-column table may need full width.
- **Overview section:** relative sizes of the Patient Count and the donut cards, and how they stack on narrow screens.
- **Table density:** row height and padding. Compact fits more patients on screen; comfortable is easier to scan.
- **Drawer width:** how wide the side drawer opens, and whether it goes full screen on mobile.

## Shape and depth

- **Corner radius:** sharp, slightly rounded or very rounded, applied consistently to buttons, inputs, cards and badges.
- **Borders vs shadows:** separate the overview cards and table with borders, subtle shadows or background color?

## Responsiveness

- Which screen sizes to support: desktop only, or also tablet and phone?
- On small screens: horizontally scroll the table, hide less important columns, or switch to a card list?

## Icons and branding

- **Icons:** Tabler Icons (Mantine's default set) for search, add, edit, delete and sorting.
- **"Fakey" branding:** plain text title, or a simple wordmark or logo? A favicon?

## States and feedback

- **Focus states:** clearly visible keyboard focus rings on every interactive element.
- **Hover states:** row hover highlight in the table, to show rows are clickable.
- **Skeletons and overlays:** match the skeleton shapes to the real content's size so the page doesn't jump when data loads.
- **Motion:** keep drawer and toast animations subtle, and respect the "reduce motion" OS setting.

## Donut chart

- Show a legend, labels on the slices, or both?
- Show counts, percentages or both on hover?
- Make it clear that slices are clickable (to filter the table), e.g. a pointer cursor and hover highlight.
