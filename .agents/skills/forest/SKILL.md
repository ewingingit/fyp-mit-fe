---
name: forest-app-ui-style
description: Universal, calm, nature-inspired UI design system based on the Forest app aesthetic. Use whenever designing or coding web apps, React Native mobile apps, therapy or speech tools (such as melodic intonation therapy), timers, wellness dashboards, or any interface that needs an earthy green palette, soft organic cards, gentle typography, and uncluttered layouts.
---
# Forest App UI Style

Apply a calming, nature-inspired, earthy minimalist aesthetic across web and mobile (including React Native) apps. It works well for focus tools, wellness apps, and gentle therapeutic experiences like melodic intonation therapy.

## When to Use

- Styling React Native mobile apps, web apps, therapy/rehab tools (e.g., melodic intonation therapy), focus timers, habit trackers, or wellness dashboards.
- When the user mentions "Forest app style", "earthy green UI", "calm organic aesthetic", or a soothing, low-stimulation interface.
- Generating StyleSheet/NativeWind/Tailwind tokens, UI specs, or components with a botanical palette.

## Color Palette

Use muted, desaturated greens and warm earthy accents instead of neon or high-contrast dark-mode colors.

- **Primary Background:** `#52B788` or `#4E8A72` (soft sage/forest green canvas)
- **Secondary / Surface Background:** `#F5F2EB` or `#FFFFFF` (warm off-white / cream for cards, sheets, and modals)
- **Primary Action / Accent:** `#65B891` or `#74C69D` (fresh leaf green for primary CTAs and active states)
- **Secondary / Highlight Accent:** `#F4A261` or `#E9C46A` (warm amber for progress highlights, active rhythm/beat cues, or rewards)
- **Destructive / Reset / Cancel:** `#E07A5F` (muted terracotta / soft coral red)
- **Primary Text (on light):** `#2D3A34` (deep forest charcoal, softer than pure black)
- **Secondary Text (on light):** `#6C7A72` (muted slate green)

## Typography

Choose friendly, rounded sans-serif typefaces to maintain a gentle, encouraging tone.

- **Font Family:** `'Nunito'`, `'Quicksand'`, `'Varela Round'`, or platform rounded sans-serif (`ui-rounded` / system rounded).
- **Large Display / Numerals / Prompts:** Light-to-regular weight (`300`-`400`), generous size (`40`-`64` px/pt), with tabular numerals for timers or counters so layout does not jitter.
- **Headings & Labels:** Medium to semi-bold (`500`-`600`), relaxed line height for easy reading, and subtle letter-spacing on small uppercase labels (`0.05em`).

## Layout & Components

- **Focal Stage:** Place the main interactive element (e.g., focus ring, audio prompt, rhythm visualizer, or illustration) inside a generous centered container or circular frame with a subtle translucent ring (`rgba(255, 255, 255, 0.25)`).
- **Buttons:** Full pill shape (`borderRadius: 9999`), comfortable touch targets (at least `48pt` height on mobile), soft horizontal padding, and gentle tactile press feedback (slight scale down or opacity change).
- **Cards & Modals:** Generously rounded corners (`borderRadius: 24`), warm cream/white background, and soft ambient elevation/shadow (`shadowColor: '#2D3A34'`, low opacity `0.08`, soft blur radius).
- **Spacing & Hierarchy:** Keep screens uncluttered with abundant breathing room. Prioritize one clear primary action per screen to lower cognitive load.
- **React Native Considerations:** Use `StyleSheet` tokens or theme objects for colors/spacing/radii, `SafeAreaView` for screen edges, and smooth, low-jolt transitions (`react-native-reanimated` or `Animated`) for visual cues like pulsing beats or breathing rings.
- **Iconography & Illustrations:** Use flat, organic vector shapes and simple line icons with rounded stroke caps (`strokeLinecap: "round"`).

## Gotchas

- Avoid pure black (`#000000`) or harsh neon greens (`#00FF00`), which break the soothing, restorative mood.
- Avoid sharp 90-degree corners on interactive elements; stick to generous radii (`16` minimum for cards, pill shape for buttons).
- Keep microcopy warm, gentle, and encouraging rather than urgent or aggressive.
- Ensure sufficient contrast on buttons and prompts so text remains readable for accessibility.