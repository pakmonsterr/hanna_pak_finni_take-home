/**
 * Fakey's Mantine theme (rules: `docs/live/design-standards.md`). Global CSS that the theme
 * object can't express (page background, focus ring) is in `theme.css`.
 */
import {
  Alert,
  Badge,
  Card,
  createTheme,
  Drawer,
  Notification,
  rem,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';

/** Design tokens, also used by components that need a raw value. */
export const COLORS = {
  page: '#FAF9F7',
  surface: '#FFFFFF',
  border: '#E8E5EE',
  rowDivider: '#EEEBF2',
  rowHover: '#F6F4F9',
  text: '#24212D',
  textSecondary: '#5F5B6B',
  ink: '#3A3547',
  focusRing: '#5546B8',
  /** Success toasts' bar: the Active status teal (the donut slice), 3.2:1 on white. */
  success: '#4F9AA2',
} as const;

/** Lining, tabular figures, so dates, ZIP codes and counts line up. */
export const TABULAR_NUMS = 'lining-nums tabular-nums';

const HEADING_FONT = "'Bricolage Grotesque Variable', system-ui, sans-serif";

/**
 * The primary action color. Shade 8 is the filled shade (`primaryShade` below), 9 its hover;
 * the lighter shades are tints of the same hue for Mantine's light and subtle variants.
 */
const ink: MantineColorsTuple = [
  '#F5F4F8',
  '#E9E7EF',
  '#D3CFDD',
  '#BAB4C8',
  '#A098B2',
  '#857D9A',
  '#6A6380',
  '#514B63',
  COLORS.ink,
  '#2A2634',
];

export const theme = createTheme({
  colors: { ink },
  // Mantine's "black" text (alerts, default buttons) is the text token, not #000.
  black: COLORS.text,
  primaryColor: 'ink',
  // Shade 8 for every color's filled variant: ink's filled shade, and red.8 is the shade of
  // Mantine's red where white text passes AA (red.6 is 3.3:1), for Delete and Discard.
  primaryShade: 8,
  fontFamily: "'Figtree Variable', system-ui, sans-serif",
  headings: {
    fontFamily: HEADING_FONT,
    fontWeight: '600',
    sizes: {
      h1: { fontSize: rem(30) },
      h2: { fontSize: rem(20) },
      h3: { fontSize: rem(20) },
    },
  },
  // Body and table text are 14px; small labels and badges 12px.
  fontSizes: { xs: rem(12), sm: rem(14), md: rem(14) },
  lineHeights: { sm: '1.5', md: '1.5' },
  // Mantine's md radius is 8px.
  defaultRadius: 'md',
  // Drawer and toast transitions turn off with the OS "reduce motion" setting.
  respectReducedMotion: true,
  components: {
    // Warnings (the possible-duplicate alert) keep Mantine's yellow with dark text: yellow's own
    // title color is 2.7:1 on its tint.
    Alert: Alert.extend({
      vars: (_theme, props) => ({
        root: props.color === 'yellow' ? { '--alert-color': 'var(--mantine-color-text)' } : {},
      }),
    }),
    // Badges: 6px corners and 12px labels (Mantine's md badge is 11px).
    Badge: Badge.extend({
      defaultProps: { radius: rem(6) },
      vars: () => ({ root: { '--badge-fz': rem(12) } }),
    }),
    // Cards' hairline border is the border token (Mantine uses gray.3).
    Card: Card.extend({
      styles: { root: { '--paper-border-color': 'var(--mantine-color-default-border)' } },
    }),
    // The date of birth calendar marks no weekend days: Mantine colors them red.6 (3.3:1 on
    // white), and a red weekend means nothing for a birth date.
    DateInput: DateInput.extend({ defaultProps: { weekendDays: [] } }),
    Drawer: Drawer.extend({
      styles: {
        // The drawer opens from the right, so only its left edge is rounded.
        content: {
          borderStartStartRadius: rem(8),
          borderEndStartRadius: rem(8),
          fontVariantNumeric: TABULAR_NUMS,
        },
        title: { fontFamily: HEADING_FONT, fontSize: rem(20), fontWeight: 600 },
      },
    }),
    // Toasts' close button is an icon with no text.
    Notification: Notification.extend({
      defaultProps: { closeButtonProps: { 'aria-label': 'Close notification' } },
    }),
  },
});

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    '--fakey-color-page': COLORS.page,
    '--fakey-color-focus': COLORS.focusRing,
  },
  light: {
    // Mantine's "body" color is the surface of cards, table, drawer and inputs; the page
    // background is `--fakey-color-page` (set on <body> in `theme.css`).
    '--mantine-color-body': COLORS.surface,
    '--mantine-color-text': COLORS.text,
    '--mantine-color-dimmed': COLORS.textSecondary,
    '--mantine-color-default-border': COLORS.border,
    // Field errors in the red that passes AA on white (red.6 is 3.3:1).
    '--mantine-color-error': 'var(--mantine-color-red-8)',
  },
  dark: {},
});
