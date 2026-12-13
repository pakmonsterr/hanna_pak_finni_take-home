/**
 * The minimal theme changes that make Mantine's defaults meet WCAG AA contrast (the e2e axe
 * scan checks it). Full theming is still deferred (`docs/plans/UI-theming.md`).
 */
import { createTheme, Notification, type CSSVariablesResolver } from '@mantine/core';

export const theme = createTheme({
  // White on blue.6 is 3.6:1; blue.8 passes 4.5:1. Also used by filled buttons' hover and focus.
  primaryShade: 8,
  components: {
    // Toasts' close button is an icon with no text.
    Notification: Notification.extend({
      defaultProps: { closeButtonProps: { 'aria-label': 'Close notification' } },
    }),
  },
});

// "Dimmed" text is gray.6 by default (3.3:1 on white); gray.7 passes.
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: { '--mantine-color-dimmed': 'var(--mantine-color-gray-7)' },
  dark: {},
});
