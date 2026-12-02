# Outside skills, by step

Surveyed on 2026-11-23. Installed by copying the skill folders into `~/.claude/skills`, without the installers (the `npx skills` tool sends telemetry).

| Step | Skill | Source | What it adds |
|---|---|---|---|
| Direction | `frontend-design` | anthropics/skills | Plan, check against the brief, build, critique. Names the common generated looks. |
| Direction | `impeccable`, `unslop` | already installed | Direction from the product; audit for generated-looking UI |
| Copy | `copywriting`, `cro` | coreyhaines31/marketingskills | Supportable claims, above-the-fold order, what to change first |
| Page structure | `landing-page` | MengTo/Skills | Section order and conversion patterns |
| Scene | `gsap-core`, `gsap-timeline`, `gsap-react` | greensock/gsap-skills | Timelines, `useGSAP` scope and cleanup, reduced motion with `matchMedia` |
| Scene | `choreograph`, `animate` | emilkowalski/skills | What moves, in what order, how much overlap, what stays still |
| Scroll | `css-native` | AThevon/genjutsu | CSS scroll timelines, view transitions, `@starting-style` |
| Scroll | `gsap-scrolltrigger`, `scroll-progress-timeline`, `scroll-scrubbed-word-reveal` | greensock, MengTo | Pinned and scrubbed chapters when CSS is not enough |
| Performance | `animation-performance`, `gsap-performance`, `fixing-motion-performance`, `core-web-vitals` | emilkowalski, greensock, ibelick, addyosmani | Transforms only, no animation through React state, the hero as a paint and shift risk |
| Final gate | `accessibility`, `fixing-metadata`, `seo`, `schema` | addyosmani, ibelick, coreyhaines31 | Reduced motion, tags, structured data |

Read but not installed: taste-skill (its motion and scenes references are worth reading; it ships its own static starter that fights a component build), make-interfaces-feel-better, design-motion-principles, vercel web-design-guidelines.

## Where the skills agree

One entrance in the hero, one or two scroll moments, and a hover and press layer. No fade-and-rise per section and no uniform staggers. This is the model in `kit/system.md`, with the hero driven by the visitor rather than played at them.

## What no skill covered, and what we do

| Gap | Our answer |
|---|---|
| Animation on prerendered React | Render the finished frame on the server, hide only the moving parts until the timeline holds its first frame (`html.motion`, `data-scene-part`), with a two-second CSS fallback |
| Scripting a believable product scene | Drive it from the product's real data in one model file; let the visitor move the one variable that carries the point, and let it rest at its most telling setting, with a play button (`kit/ScrubHero.tsx`, `kit/scrub-model.ts`). For motion no control drives: one timeline, text changes as timeline calls (`kit/scene.ts`) |
| The edges of a visitor-driven hero | Check both ends of the control against the product: with no data the picture shows nothing known, with little data the interval the product reports |
| Reduced motion for a scroll story | The finished frame, with nothing hidden |
| Smooth-scroll libraries | Not used. Native scrolling. |
| Inline styles under a strict Content-Security-Policy | No skill mentions it. Prerendered `style="..."` is dropped by `style-src 'self'`, and the dev server never shows it. SVG attributes, classes and `:nth-child` rules instead; a test that fails on `style="` in prerendered HTML |
| A product whose examples or demo data ship in the image | Check they load on the real, read-only container, in a new account: demo data that fails to import fails silently, and the dev setup never shows it |
