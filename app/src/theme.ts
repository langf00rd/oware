export const colors = {
  bg: '#F4EBDD',
  ink: '#3B2414',
  muted: '#7A5F49', // secondary text: 4.5:1 on the cream background (the old #8A6E57 was 4.0:1)
  wood: '#8B5A2B',
  pit: '#5C3A1A',
  seed: '#F3E3C3',
  accent: '#E9A23B',
  // Meaning, used only where something went right, wrong, or needs attention:
  danger: '#D32F2F', // errors, losses, leaving, signing out
  success: '#2E7D32', // wins, rating gains, someone coming back
  warning: '#E9A23B', // a dropped connection: worth knowing, not yet a problem
  /** Ink at 5%: the fill for cards and tiles on the cream background. */
  tint: 'rgba(59, 36, 20, 0.05)',
  /** Ink at 10%: dividers inside cards. */
  line: 'rgba(59, 36, 20, 0.1)',
};

/** Spacing on a 4/8-point grid. Related things sit close; separate groups get twice the gap. */
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, xxxl: 48 };

/** Type scale: four sizes only. */
export const size = { title: 40, heading: 20, body: 16, meta: 13 };

// Fredoka: rounded and playful, but plain enough to stay out of the way.
export const fonts = {
  medium: 'Fredoka_500Medium',
  semibold: 'Fredoka_600SemiBold',
  bold: 'Fredoka_700Bold',
};
