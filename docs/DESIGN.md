# Design

Calm, professional and never dull: pale pages, strong navy panels, a pastel accent, and a colour of its own for each subject. The look is fixed here. What goes on each screen comes from [PRODUCT.md](PRODUCT.md).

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

- **Dark fill (`deep`):** the menu, table headers, the main button, and one strong panel on a screen. It gives the page its weight, so the app never looks washed out.
- **Accent:** selected, happening now, or wants a look. Also the main button on a dark panel.
- **Second colour:** other buttons, filters and quiet highlights.
- **Status colours are separate** and never change with the theme: green for done, red for absent, overdue or failed. Always with a word, never colour alone.

### More colours, each with a meaning

Six extra colours stop the app looking like one shade: violet, amber, leaf, sky, coral and rose. Each belongs to something and keeps it on every screen. `lib/tones.ts` holds the list.

- **Subjects:** Maths violet, Science leaf, English coral, Social Science amber, Hindi rose, Computers sky. A subject looks the same in the timetable, homework, results and its own page.
- **Calendar:** exams violet, events coral, holidays leaf, meetings amber, notices sky.
- Large areas use the pale version with dark text. The full colour is for icons, chart marks and small blocks.
- Never pick one just for decoration. If it has no meaning, use the theme.

In dark mode the accent keeps its pastel, the second colour becomes a deep tint and charts use lighter fills. The themes and the six extra colours passed a colour-blind check in both modes. Check again if one changes.

## Type

**Manrope.** Body 14px, small 12.5px (nothing smaller), panel title 16px, page title 23px, key number 21px. Figures line up in tables. Sentence case everywhere.

## Shape and space

- Panels 18px corners, buttons and fields 9px, pills fully round. No border on panels, no shadow except on things that float.
- 16px between panels, 18px inside them.
- Side menu 220px on a computer, hidden behind a button on a tablet, bottom bar on a phone.

## Order on a screen

Not everything matters equally, and the page should say so before anyone reads it.

1. **One thing first.** The answer to why this person opened the page, in the strongest form: a `Hero`, or a large chart or register. Only one per screen.
2. **What to do about it.** Waiting jobs, each with one button.
3. **What helps.** Related lists, charts and the month, in quiet panels.

**Full, not crowded.** A page with one small list and white space below it is unfinished: add what the person would look for next. A page where everything shouts is crowded: move the least used part behind a tab, a drawer or its own page. Each thing shown opens in one click.

## Choosing how to show something

Before adding another card or table, ask whether there is a clearer and more interesting form. These are in `components/show/`.

| Content | Form | Part |
|---|---|---|
| The most important thing now | Dark panel with one action | `Hero` |
| A day, or a history | Steps joined by a line | `Chain` |
| Stages of one thing (fee quarters, an exam) | Steps across | `Path` |
| The school day | Ribbon of lessons where width is time; stacked blocks in narrow places | `DayRibbon`, `DayStack` |
| One percentage with a limit, like 75% | Ring with a mark | `Ring` |
| A percentage in a list | Thin bar | `Meter` |
| How many of a small group | One square each | `Dots` |
| Every class at once | Colour grid | grid of buttons |
| A month of days | Small month, days coloured | `Month` |
| Something on a date | Day and month block | `DateBlock` |
| Things to act on | Rows with one button each | `Rows`, `Row` |
| A door to a class or a subject | Coloured tile | `Tile` |
| Change over time | Filled line | `Trend` |
| Comparing groups | Bars | `Bars` |
| Parts of a whole | Donut, at most five parts | `Donut` |
| People to compare or sort | Table with a details drawer | `Table`, `Drawer` |
| A few key numbers | Number tiles, one of them dark | `Stats`, `Stat` |

Use at least three different forms on a main screen, and never the same form twice in a row without a reason.

## Movement

150 to 300ms, easing out, and only to show what changed: a drawer opening, a row being marked, a bar growing once. No bouncing, no floating decoration. Respect the device's reduced-motion setting.

## Shared parts to build once

Button, Field, Select, Dialog, Drawer, Table with paging, Tabs, Pill, Avatar (photo or initials), Empty, Error, Loading, Toast, Page header, Day ribbon, Class grid, Calendar, Line, Bars, Donut.

## Avoid

Gradients, glass blur, glowing shadows, greeting banners, sparkle icons, capital-letter labels, a badge beside every title, confetti, emoji in the interface, stock photos of people, invented numbers.
