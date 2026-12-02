# Outside skills, by step

Surveyed on 2026-11-23. Installed by copying the skill folders into `~/.claude/skills`, without the installers (the `npx skills` tool sends telemetry).

| Step | Skill | Source | What it adds |
|---|---|---|---|
| Direction | `frontend-design` | anthropics/skills | Plan, check against the brief, build, critique. Names the common generated looks. |
| Direction | `impeccable`, `unslop` | already installed | Direction from the product; audit for generated-looking UI |
| Direction | awesome-design-md (not a skill: a library) | VoltAgent/awesome-design-md, MIT | DESIGN.md files for 84 public sites (Linear, Stripe, Vercel, Notion, Apple and others): tokens, type scale, components, do's and don'ts, breakpoints. See Reference looks below |
| Copy | `copywriting`, `cro` | coreyhaines31/marketingskills | Supportable claims, above-the-fold order, what to change first |
| Page structure | `landing-page` | MengTo/Skills | Section order and conversion patterns |
| Scene | `gsap-core`, `gsap-timeline`, `gsap-react` | greensock/gsap-skills | Timelines, `useGSAP` scope and cleanup, reduced motion with `matchMedia` |
| Scene | `choreograph`, `animate` | emilkowalski/skills | What moves, in what order, how much overlap, what stays still |
| Scroll | `css-native` | AThevon/genjutsu | CSS scroll timelines, view transitions, `@starting-style` |
| Scroll | `gsap-scrolltrigger`, `scroll-progress-timeline`, `scroll-scrubbed-word-reveal` | greensock, MengTo | Pinned and scrubbed chapters when CSS is not enough |
| Performance | `animation-performance`, `gsap-performance`, `fixing-motion-performance`, `core-web-vitals` | emilkowalski, greensock, ibelick, addyosmani | Transforms only, no animation through React state, the hero as a paint and shift risk |
| Final gate | `accessibility`, `fixing-metadata`, `seo`, `schema` | addyosmani, ibelick, coreyhaines31 | Reduced motion, tags, structured data |

Read but not installed: taste-skill (its motion and scenes references are worth reading; it ships its own static starter that fights a component build), make-interfaces-feel-better, design-motion-principles, vercel web-design-guidelines.

## Reference looks

When the owner names a site the product should look like, check whether [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) has it (`design-md/<site>/DESIGN.md`, checked 2026-12 with 84 sites). Read that file for how the site is built, not for what it looks like:

| Take | Leave |
|---|---|
| How many accents it allows and where (Linear: one, only on the mark, the main button, focus and links) | The brand's own colours, typeface, logo shapes and wording |
| The size of its scales: surface steps, type sizes, radii, spacing | Its proprietary fonts (the files name substitutes) |
| Its Don'ts, which are often rules this kit already has in other words | A dark-only or light-only page: this kit ships both themes |
| How it collapses at each breakpoint | Anything that breaks a rule in `kit/system.md` |

The product keeps its own world, accent and signature mark from the brief. A page that copies a brand's look reads as that brand: it misleads visitors and gives the product no face of its own.

The files also show what a complete DESIGN.md holds; use their section list for the product's own (Order of work, step 2). They are extracted from public CSS by a third party and can be stale or wrong; each has a Known Gaps section. Google's `@google/design.md` package lints the format (`npx @google/design.md lint DESIGN.md`).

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
