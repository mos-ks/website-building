# The site system

One system for product landing sites. A new site reuses all of it and fills in the brief at the bottom: an accent, a hero object with its control, and a signature mark.

## Shared parts

| Part | Rule |
|---|---|
| Ground | One tinted neutral ramp for every surface, line and text (`tokens.css`). Light and dark theme, both first-class. No gradients, glows or full-bleed colour. The light page is near white (red and blue within 3 of each other, such as `#fafaf9`), never cream or beige by reflex; the world tints the lines, the raised surfaces and the accent. |
| Colour | One accent: the primary button, links and the one thing the product flags. At most one second colour, and only if it means one thing (uncertainty, a warning). |
| Type | One sans family for everything people read, weights 400 and 500. A mono face only for identifiers the product prints (ids, file names, values). Sentence case, no uppercase labels, no eyebrows above headings. Tabular figures for every number. |
| Width | Pages fill the window. No max-width on a page, a section or a block of text, in px or in `ch`: text runs the width of the column it sits in, and the grid sets that column. Page margin `clamp(24px, 6vw, 120px)`. |
| Rhythm | Sections 96px apart, 128px from 640px wide. Title to intro 20px, intro to content 56px. |
| Shape | 4px tags, 6px controls, 12px cards and panels. Flat: hairlines and one raised tone separate sections; one soft shadow under a panel in the light theme. No coloured stripe down one side of a card, row, message or quote (a side border or an inset shadow): mark a state with a tint, a full hairline, an icon or a label. |
| Header | 64px, sticky, hairline below. Left: mark, name, stage ("Beta"), links only to pages people look for by name. Right, in this order: language menu, theme button, Sign in, one button. No section anchors. It must fit 320px in every language. Reasons in SKILL.md, Header. |
| Footer | Raised ground: product links (sections, docs, sign in), imprint, privacy, terms, provider. No language or theme control: those are in the header. |
| Languages | Each language at its own path, the default at the root. Formal address where the language has one. Number formats follow the language (decimal comma, interval separators). |
| Copy | What the product does for whom, in plain words, with facts from the product. Short sentences. No hype words, no exclamation marks, no claims that cannot be checked. No dash as a mid-sentence break. |
| Stage | If the product is a free beta, the site says so and shows no prices. One call to action, leading to an email registration. |

## Page order

1. Hero: a headline that says in one plain sentence what the product does for the visitor, one or two lead lines, the registration start with one line on the price or stage and what happens next, and beside them the hero object. The whole row fits the first screen at 1280x800: one line per row, no text under 12px, every row that needs action visible, the grouping and tints kept, and only the rows that need nothing folded into one line.
2. One worked case from the product, start to end, that the visitor understands without the product's terms (SKILL.md, Invite before you explain).
3. How it works (three steps, numbered because they are a sequence).
4. At most one more section the visitor handles, if it shows something the hero does not.
5. What it connects to or covers.
6. The registration start again, with a contact option.

## The hero

One object that is the product's own output, beside the headline, driven by the visitor.

| Part | Rule |
|---|---|
| One object | The hero shows one thing. No section further down repeats it in another form. |
| What it is | Real product output or a real quantity the product computes, from the product's data in a model file (`scrub-model.ts`). Nothing made up. When the product hands its user a result (a list, a file, an email), the hero shows that result. |
| The control | One real control over the variable that carries the point: how much data is in, a divider between input and output, which item is shown. Native input where one exists (`input type=range`), keyboard, touch, a label and a value text. |
| At rest | The hero rests at its most telling setting, the state the server renders, and never moves by itself, so every visit, screenshot and link preview shows the same figures. A play button may run the control once from end to end. No loop. |
| Edges | Check both ends of the control against the product. With nothing known, the picture shows nothing known (marks spread over the whole range, not a confident point). With little data, the uncertainty the product reports. The page never claims more than the product would. |
| Form | The form the product itself uses (a chart on its scale, an image and its result, a list of documents), in the ink of the page, with the product's own mark. Not a shape chosen because it looks good. |
| Caption | One or two sentences under it say what one mark is and what the edge cases mean. A short hint in the panel says what moving the control does. If you cannot write the caption, the object is decoration: change it. |
| Place | Beside the headline from 1280px; under the registration start below that. |
| Engine | Many marks: a canvas on `field.ts`. Figures and labels: HTML over the canvas, so they are prerendered, selectable and read by screen readers. Under reduced motion the marks jump instead of moving. |

## Motion: three layers and no more

| Layer | What | How |
|---|---|---|
| Hero | The object above, driven by the visitor, at rest until the visitor moves it or presses play. | `ScrubHero.tsx` (state for the control's value, canvas on `field.ts`). `scene.ts` (`useScene`) for a timeline no control drives. The server renders the finished state; `html.motion` hides moving figures until the first frame is set. |
| Develop | The marks and lines of one or two pieces of product output draw themselves in as they scroll into view, tied to the scroll position. Text never develops. | `develop-group`, `develop-fade`, `develop-draw`, `develop-rise`, `develop-self` in `motion.css` (CSS scroll timelines, no script, static fallback). |
| Answer | Controls answer a press (scale 0.97, 120ms) and hover (colour, 150ms). | `press` utility; the `.scrub` thumb grows a little while held. |

Not allowed: fade-and-rise on every section, uniform staggers on cards, parallax on text, smooth-scroll libraries, custom cursors, gradients and glows, any motion that does not show something the product does.

## Building a timeline

1. Use real product data and real product UI. If the product prints a number, the last frame shows that number.
2. The finished state is what the server renders. The page is complete without script.
3. Mark the root `data-scene` and every moving part `data-scene-part`. Load `theme.js` in the head so `html.motion` is set before first paint; this keeps the finished state from flashing before the rewind. Set `data-scene-state` once the first frame is in place.
4. No inline styles in server-rendered HTML (see the rule in SKILL.md). Place marks with SVG attributes or classes and animate those attributes; give ordered children their index with `:nth-child` rules.
5. Put every tween and text change on one timeline (`tl.to`, `tl.set`, `tl.call`), so it can pause, restart and be reverted.
6. Give the first events the most time, then pick up speed, then settle with one slower move.
7. Start when a third is on screen. Pause off screen. Nothing loops by itself.

## Brief for a new product

Fill this in before any visual work. One line each.

| Part | This product |
|---|---|
| Product in one sentence | |
| World (a place or material the product belongs to; it sets the tint of the ramp and the accent) | |
| Accent (light and dark values, contrast of white on it) | |
| Second colour, if it means one thing | |
| Hero object (which real output, from which data) | |
| The control, and what moving it shows | |
| What the object shows at each end of the control | |
| Caption: what one mark is | |
| Signature mark (one small detail only this product has) | |
| What develops on scroll | |
| Languages | |
| Call to action, and what happens after it | |
