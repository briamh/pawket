// Pawket design tokens, carried over from the web mockup (mockup/src/styles.css).

export const colors = {
  ink: '#3e4a5e',
  inkSoft: '#7a8496',
  muted: '#9aa1ad',
  line: '#e7e1d4',
  paper: '#fffdf7',
  cream: '#fff6e6',
  butter: '#ffe08a',
  butterDeep: '#f5c14b',
  blue: '#d7ebfa',
  blueDeep: '#7fb6e0',
  pink: '#fde0e5',
  pinkDeep: '#ec8497',
  mint: '#d9f1df',
  mintDeep: '#7cc393',
  peach: '#ffe4cf',
  neg: '#d9577a',
  pos: '#3f9a67',
  sky: '#a7d7fd',
} as const

// Soft pastel fills behind category icons.
export const tints = {
  butter: colors.butter,
  mint: colors.mint,
  pink: colors.pink,
  blue: colors.blue,
  peach: colors.peach,
  cream: colors.cream,
} as const
export type Tint = keyof typeof tints

// Font family names as registered by useFonts in the root layout.
export const fonts = {
  display: 'Fredoka_600SemiBold',
  displayBold: 'Fredoka_700Bold',
  displayMedium: 'Fredoka_500Medium',
  body: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_700Bold',
  bodyHeavy: 'Nunito_800ExtraBold',
  hand: 'Gaegu_400Regular',
  handBold: 'Gaegu_700Bold',
} as const

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 } as const
export const border = { thin: 2, thick: 2.5 } as const

// The mockup's flat, offset "sticker" shadow.
export const shadow = {
  shadowColor: colors.ink,
  shadowOffset: { width: 2, height: 3 },
  shadowOpacity: 0.14,
  shadowRadius: 0,
  elevation: 2,
} as const
