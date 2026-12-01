# Lead Line Lens design system

**Thesis: your water line, marked out.** Before anyone digs in New York, utility crews spray the sidewalk with
color-coded marks, and blue means drinking water. Lead Line Lens borrows that language to make the pipe under the
sidewalk visible. It refuses the category default: a blue water drop, a map pin and a stock dashboard.

## Color
| Token | Hex | Use |
|---|---|---|
| `--concrete` | #EDEDE9 | Page ground |
| `--slab` | #F8F8F5 | Panels, inputs |
| `--joint` | #D3D4CE | 1px rules, like sidewalk joints |
| `--ink` / `--ink-2` / `--muted` | #14191D / #394248 / #5D666C | Text (all pass 4.5:1 on concrete) |
| `--markout` | #1655D8 | Utility-locate blue: the line, links, buttons, our model |

Status colors come from the pipe materials themselves:

| Status | Fill | Text | Why |
|---|---|---|---|
| Lead | #C8361A | #A82C14 | Red lead (minium), the pigment made from lead |
| Galvanized | #D3A21A | #7A5A00 | Zinc-chromate primer yellow |
| Unknown | graphite hatch #5A6167 | #474E54 | The map convention for "no data" |
| Not lead | #1FA37F | #17725A | Copper verdigris (most non-lead lines are copper) |

Rules: status colors always come with a label, and "unknown" always carries the hatch, so nothing relies on color
alone. Our model's numbers are always blue, never red, so an estimate can't be mistaken for a city record.
Validated with the dataviz palette checker: lightness band, color-blind separation and normal-vision separation
pass; graphite is deliberately low-chroma and always hatched.

## Type
- **Display:** Archivo at 62% width, weight 800, uppercase. The voice of contractor stamps in NYC sidewalks.
- **Text:** Atkinson Hyperlegible Next, designed by the Braille Institute for readers with low vision. The slashed
  zero is part of that design.
- **Data:** Atkinson Hyperlegible Mono, only for record numbers (block, lot, counts).
- All three are self-hosted from `public/fonts` (SIL Open Font License).

## Motifs and components
- **The line drawing** (`LineDiagram`): the signature. A cut through the sidewalk from the water main to the meter.
  It takes the material's color; solid means someone saw it, dashed means paperwork, dotted means not checked,
  hatched means unknown. It draws itself from the main to the building once per result (skipped with reduced motion).
- **Mark-out dashes:** active nav underline, example chips, list bullets.
- **Dot map** (`DotMap`): every 200 m square in the city, one sequential hue per layer.
- Panels are flat slabs with a 1px joint and a soft offset shadow. Corners are 3px. No gradients, glass or glow.

## Logo
The mark is an L-shaped service line. The part you could see in a basement is solid; the part under the sidewalk
is hatched, because nobody has seen it. Built and tested with the logo-design skill (16 px pixel test, one-color,
reversed). Files are in `public/brand/`: color, ink and white symbols, a small-size cut with fewer, thicker stripes
for favicons, and horizontal lockups. Keep clear space equal to the stem width on every side. Minimum size is 16 px
for the small cut and 24 px for the full symbol. Don't recolor the hatch separately from the stem.
