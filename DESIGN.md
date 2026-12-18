# OfferA Design System

## Direction

OfferA is a city field guide for local commerce. Its visual cues come from compact city indexes and contemporary wayfinding: crisp white space, confident ink typography, cobalt route markers and practical metadata. Photography shows the real offer or business and carries the emotional weight; the interface keeps location, savings and redemption legible.

The interface avoids cream editorial tropes, generic purple gradients, orange deal badges, decorative glass panels and repetitive card grids. Color signals navigation, trust and state; it does not replace clear labels.

## Color tokens

| Role | Light | Dark | Use |
|---|---|---|---|
| Page | `#FFFFFF` | `#0C1320` | Main canvas; light mode is always pure white |
| Surface | `#F5F7FB` | `#141E2D` | Cards, controls and layered panels |
| Ink | `#142033` | `#EFF4FB` | Primary text |
| Muted | `#59677D` | `#A5B2C4` | Secondary text and metadata |
| Cobalt | `#2458D3` | `#7DA4FF` | Links, focus, active state and navigation |
| Action | `#2458D3` | `#2458D3` | Primary buttons and white-on-color badges |
| Teal | `#087F69` | `#4DD1AD` | Success and verified states |
| Danger | `#C32645` | `#FF8297` | Errors and destructive actions |
| Divider | `#E5EAF1` | `#2A3749` | Borders and separators |

Offer discounts use the cobalt action token. Pending states use blue labels and icons; no orange-family hue is used in the interface.

## Type

- Manrope is the display and interface family, with system sans-serif fallback.
- Form controls use 16px input text to avoid mobile browser zoom; supporting copy stays readable and essential instructions are not confined to metadata.
- Headings use a compact, strong hierarchy. Numeric prices and counts use tabular figures where columns compare values.

## Spacing and shape

- Base rhythm is 4px; standard gaps and paddings use 8px increments.
- Customer content uses 16px mobile gutters, then widens at tablet and desktop breakpoints.
- Inputs, cards and sheets use 12–20px radii; pill shapes are reserved for compact filters and status labels.
- Borders use the divider token; shadows are restrained and reserved for floating layers.

## Responsive behavior

- **Customer mobile:** compact sticky app bar, in-page search, horizontal category rail, portrait offer imagery, four-item fixed bottom navigation and safe-area padding. Offer detail places a full-width redemption action above the bottom navigation.
- **Customer desktop:** centered wide content, full navigation, denser offer discovery and an optional map column.
- **Merchant/admin:** task-focused dashboards with a desktop rail; phone layouts use a compact header, scrollable section navigation or a drawer and stack data panels. Tables must scroll or convert to readable cards.
- Responsive checkpoints are 320, 375, 390, 430, 768, 1024 and 1440 CSS pixels.

## Interaction and accessibility

- Touch controls have at least 44px hit areas, visible focus states and explicit labels.
- Light, dark and system themes are available; all semantic tokens have both mappings.
- Respect `prefers-reduced-motion`; animate opacity and transforms only for short feedback.
- Bottom sheets contain scroll chaining and leave safe-area room. Sticky controls never cover the focused field or primary content.
- Loading, empty and error states preserve layout space and explain the next useful action.

## PWA boundary

OfferA uses a standalone web app manifest and installable vector icon. The service worker only uses the network for navigation and falls back to a static offline page; it never caches API, authentication or personalized responses.
