import { animations } from '@tamagui/config/animations-css'
import { defaultConfig } from '@tamagui/config/v6'
import { APP_FONT_FAMILY } from '@/constants/theme'
import { createTamagui } from 'tamagui'

const outfitFont = <F extends { family: string }>(font: F) => ({
  ...font,
  family: APP_FONT_FAMILY,
})

export const config = createTamagui({
  ...defaultConfig,
  animations,
  fonts: {
    ...defaultConfig.fonts,
    body: outfitFont(defaultConfig.fonts.body),
    heading: outfitFont(defaultConfig.fonts.heading),
  },
  media: {
    ...defaultConfig.media,
    // add your own media queries here, if wanted
  },
})

type OurConfig = typeof config

declare module 'tamagui' {
  interface TamaguiCustomConfig extends OurConfig {}
}
