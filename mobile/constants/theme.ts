// Paleta de colores de la Base Rebelde (Star Wars × Kuromi × Cat)
export const COLORS = {
  // Fondos oscuros del universo
  bg:         '#0A0A0F',
  bgSurface:  '#12121A',
  bgCard:     '#1A1A28',

  // Accentos principales
  primary:    '#6B00C4',   // Kuromi púrpura
  secondary:  '#00D4FF',   // HUD azul galáctico
  accent:     '#FF69B4',   // Rosa kawaii

  // Perlas brillantes
  pearl:      '#FFD700',
  pearlGlow:  '#FFF0A0',

  // Stats
  hunger:     '#FF6B35',
  affection:  '#FF69B4',
  xp:         '#A8FF3E',

  // UI
  text:       '#F0F0FF',
  textMuted:  '#888899',
  border:     '#2A2A40',
  error:      '#FF4444',
  success:    '#44FF88',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const FONT_SIZE = {
  xs:  10,
  sm:  12,
  md:  14,
  lg:  18,
  xl:  24,
  xxl: 32,
} as const;

export const BORDER_RADIUS = {
  sm:   6,
  md:  12,
  lg:  20,
  full: 9999,
} as const;

// Post-it colors disponibles en el tablero
export const POSTIT_COLORS = [
  '#FFD700', // dorado (default)
  '#FF69B4', // rosa
  '#00D4FF', // azul galáctico
  '#A8FF3E', // verde neón
  '#FF6B35', // naranja
  '#C084FC', // lila
] as const;

export type PostItColor = typeof POSTIT_COLORS[number];
