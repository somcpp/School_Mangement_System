# Design

Calm, soft and professional: pale backgrounds, navy text, one pastel accent. The look is fixed here. What goes on each screen comes from [PRODUCT.md](PRODUCT.md).

## Colours

Pink is the default. People can switch theme from the top bar, and the choice is remembered.

| Theme | Accent | Second | Dark fill | Second chart colour |
|---|---|---|---|---|
| **Pink** | `#fcccfc` | `#cde9f0` | `#17446f` | `#5fb0cc` |
| Lavender | `#d9ccff` | `#cfeadb` | `#372f6e` | `#5fb585` |
| Mint | `#b4ead1` | `#fbe5c6` | `#14503f` | `#e0a050` |
| Peach | `#ffcfb5` | `#cfe2f7` | `#5a2f3c` | `#6fa6dc` |
| Butter | `#ffdf86` | `#d3e4f6` | `#1f3a5f` | `#6fa6dc` |
| Sky | `#b7d7ff` | `#e6dcf8` | `#1c3b78` | `#9a7edb` |

| Surface | Light | Dark |
|---|---|---|
| Page | `#f8f8f8` | `#0f1722` |
| Panel | `#ffffff` | `#182231` |
| Inset | `#f7f7f8` | `#1f2b3c` |
| Line | `#e3e5e8` | `#2d3b50` |
| Text | `#1a222c` | `#e4eaf2` |
| Quiet text | `#636b76` | `#a3b0c1` |

- **Accent:** the main button, the selected menu item, and "now". Text on it is always dark.
- **Second colour:** other buttons, filters and highlights.
- **Dark fill:** the strongest mark on the page. Use it little.
- **Status colours are separate** and never change with the theme: green for done, red for absent, overdue or failed. Always with a word, never colour alone.
- In dark mode the accent keeps its pastel, the second colour becomes a deep tint, and the dark fill becomes a light blue.
- Charts use accent, second chart colour and dark fill. All six themes passed a colour-blind check in both modes. Check again if a colour changes.

## Type

**Manrope.** Body 14px, small 12.5px (nothing smaller), panel title 16px, page title 23px, key number 21px. Figures line up in tables. Sentence case everywhere.

## Shape and space

- Panels 18px corners, buttons and fields 9px, pills fully round. No border on panels, no shadow except on things that float.
- 16px between panels, 18px inside them.
- Side menu 220px on a computer, hidden behind a button on a tablet, bottom bar on a phone.

## Choosing how to show something

Not everything is a card. Pick the form that fits.

| Content | Form |
|---|---|
| People to compare or sort | Table with a details drawer |
| A register | Rows with Present, Absent, Late |
| Every class at once | Colour grid |
| A day or week | Time strip or timetable |
| Things to act on | Plain list with one button each |
| Change over time | Line |
| Comparing groups | Bars |
| One number | Just the number and its label |

## Movement

150 to 300ms, easing out, and only to show what changed: a drawer opening, a row being marked, a bar growing once. No bouncing, no floating decoration. Respect the device's reduced-motion setting.

## Shared parts to build once

Button, Field, Select, Dialog, Drawer, Table with paging, Tabs, Pill, Avatar (photo or initials), Empty, Error, Loading, Toast, Page header, Day strip, Class grid, Calendar, Line, Bars, Donut.

## Avoid

Gradients, glass blur, glowing shadows, greeting banners, sparkle icons, capital-letter labels, a badge beside every title, confetti, emoji in the interface, stock photos of people, invented numbers.
