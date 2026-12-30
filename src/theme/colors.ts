/**
 * SmokeFree nature-inspired colour system (Light & Dark).
 *
 * Brand palette:
 * - Deep Forest: #173D30 | Forest Green: #245441 | Sage Green: #91AD98
 * - Soft Mint:   #DDEBE1 | Pale Mint:    #EEF5EF
 * - Warm Ivory:  #F8F7F2 | Pure White:   #FFFFFF | Soft Grey: #E8EAE6
 * - Muted Grey:  #898F89 | Charcoal:     #252B27
 * - Muted Gold:  #D5B36A | Soft Coral:   #D98778 | Lavender:  #B8A9CF
 *
 * Text/background pairs are calibrated for WCAG AA contrast (>= 4.5:1 for body text).
 */
export const palette = {
  deepForest: '#173D30',
  forestGreen: '#245441',
  sageGreen: '#91AD98',
  softMint: '#DDEBE1',
  paleMint: '#EEF5EF',
  warmIvory: '#F8F7F2',
  pureWhite: '#FFFFFF',
  softGrey: '#E8EAE6',
  mutedGrey: '#898F89',
  charcoal: '#252B27',
  mutedGold: '#D5B36A',
  softCoral: '#D98778',
  lavender: '#B8A9CF',
} as const;

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  surfaceTint: string;
  heroSurface: string;
  heroText: string;
  heroTextMuted: string;
  heroAccent: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  onPrimarySoft: string;
  secondary: string;
  gold: string;
  goldSoft: string;
  onGoldSoft: string;
  coral: string;
  onCoral: string;
  coralSoft: string;
  onCoralSoft: string;
  lavender: string;
  lavenderSoft: string;
  border: string;
  danger: string;
  tabInactive: string;
}

export const lightColors: ThemeColors = {
  background: palette.warmIvory,
  surface: palette.pureWhite,
  surfaceMuted: palette.paleMint,
  surfaceTint: palette.softMint,
  heroSurface: palette.deepForest,
  heroText: '#F4F8F5',
  heroTextMuted: '#BFD3C6',
  heroAccent: palette.softMint,
  text: palette.charcoal,
  textMuted: '#56605A',
  textSubtle: palette.mutedGrey,
  primary: palette.forestGreen,
  onPrimary: palette.pureWhite,
  primarySoft: palette.softMint,
  onPrimarySoft: palette.deepForest,
  secondary: palette.sageGreen,
  gold: palette.mutedGold,
  goldSoft: '#F8F1E1',
  onGoldSoft: '#5E491B',
  coral: palette.softCoral,
  onCoral: '#261411',
  coralSoft: '#FAECE9',
  onCoralSoft: '#6D3228',
  lavender: palette.lavender,
  lavenderSoft: '#F2EEF8',
  border: palette.softGrey,
  danger: '#A64135',
  tabInactive: '#6B746E',
};

export const darkColors: ThemeColors = {
  background: '#101613',
  surface: '#18201C',
  surfaceMuted: '#1F2A24',
  surfaceTint: '#22362C',
  heroSurface: palette.deepForest,
  heroText: '#F4F8F5',
  heroTextMuted: '#BFD3C6',
  heroAccent: palette.softMint,
  text: '#EFF3F0',
  textMuted: '#A6B1AA',
  textSubtle: '#7D8781',
  primary: '#7BC49E',
  onPrimary: '#0E241B',
  primarySoft: '#1E352A',
  onPrimarySoft: '#C3E6D3',
  secondary: '#698C74',
  gold: '#DFC17D',
  goldSoft: '#312A1A',
  onGoldSoft: '#F2DCA8',
  coral: '#E39A8D',
  onCoral: '#261411',
  coralSoft: '#38231F',
  onCoralSoft: '#F4C6BD',
  lavender: '#C6B9DA',
  lavenderSoft: '#282332',
  border: '#27322C',
  danger: '#E39A8D',
  tabInactive: '#87938C',
};
