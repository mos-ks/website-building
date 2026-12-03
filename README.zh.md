# website-building

一个用于产品落地页的 Claude Code skill。首屏用一句话说明产品做什么，主视觉是访客可以拖动的产品真实输出，价格和注册后会发生什么就放在注册按钮旁边。在与 `ui-ux-pro-max`、Anthropic 的 `frontend-design` 和原生 Claude 的盲评排名中，它生成的页面在一份从未用于调优的需求文档上排名第一。

[English](README.md) | 中文 | [日本語](README.ja.md) | [한국어](README.ko.md)

![用该 skill 生成的页面：访客拖动容差，索赔总额和每一行发票明细随之变化](docs/demo.gif)

*Claude Code 在基准测试中使用该 skill 生成的页面，未经修改。更多页面见[示例库](https://mos-ks.github.io/website-building/gallery/)。*

## 安装

在 Claude Code 中，以插件方式安装：

```
/plugin marketplace add mos-ks/website-building
/plugin install website-building@website-building
```

对于 Claude Code、Codex、Cursor 和其他能读取 skill 的 agent，使用 [skills CLI](https://github.com/vercel-labs/skills)：

```
npx skills add mos-ks/website-building
```

或者直接克隆到你的 skills 文件夹：

```
git clone https://github.com/mos-ks/website-building ~/.claude/skills/website-building
```

在 Windows PowerShell 中，克隆目标路径是 `$HOME\.claude\skills\website-building`；如果只用于单个项目，请使用该仓库内的 `.claude/skills/website-building`。安装后请开启新会话。当对话涉及产品网站、发布页或网站动效时，Claude 会加载该 skill，你也可以用 `/website-building` 直接调用。

## 它有帮助吗？

![使用与不使用该 skill 的对比](docs/with-and-without.png)

每次运行都是默认设置的全新 Claude Code 安装（Claude Opus 5.5）：配置文件夹里只有登录信息，没有 CLAUDE.md，没有其他 skill，没有 MCP 服务器，各组使用相同的提示词和工具。共两个任务，每个任务是一份简短需求加一个页面应当使用的虚构数据文件，并注明“不要等待提问”：

- **库存预测：**一个面向小型店铺的补货预测应用的落地页。该 skill 是在这个任务上调优的。
- **发票核对（调优后编写）：**一个把餐厅发票与送货单进行核对的应用的落地页。它是在 skill 定稿之后写的，在下文的重跑之前从未用来修改 skill。

四组，每组运行 3 次：本 skill、无 skill、Anthropic 的 `frontend-design` 和 `ui-ux-pro-max`。

| | 通过的检查 | 盲评排名，库存预测 | 盲评排名，发票核对（调优后编写） | 加载字体 CDN | 手机上横向滚动 | 无脚本时可见的文本 |
|---|---|---|---|---|---|---|
| **website-building** | **100%** (48/48) | **1.4** (9 次中第一名 6 次) | 2.3 (9 次中第一名 3 次) | 6 次运行中 0 次 | 6 次运行中 0 次 | 99 到 100% |
| `ui-ux-pro-max` | 73% (35/48) | 2.0 | **1.6** (9 次中第一名 4 次) | 6 次运行中 1 次 | 6 次运行中 3 次 | 55 到 73% |
| `frontend-design` | 69% (33/48) | 3.3 | 2.3 | 6 次运行中 6 次 | 6 次运行中 2 次 | 55 到 95% |
| 无 skill | 71% (34/48) | 3.2 | 3.8 | 6 次运行中 0 次 | 6 次运行中 1 次 | 63 到 73% |

**如何解读。**每个任务的 8 项检查来自该 skill 自身的规则（主视觉是产品的输出、访客可以操作它、页面在没有脚本时也能工作、不使用字体 CDN、用词平实、不编造声明、注册之后会发生什么），所以在这些检查上得分高是预期之中的。盲评排名更公平：对每次运行，一名评审以随机字母作为标识，同时查看四个页面的桌面端和手机端截图及文本，并以产品所有者选择发布哪一个的角度进行排名。每次运行评审 3 次，每次重新打乱字母，因为单次评审噪声较大；表中是四组中的平均名次（1 为最好）。最后三列是在浏览器中测量的，不是评审给出的。

**其他方案接近的地方。**在发票需求上，`ui-ux-pro-max` 的平均名次更好（1.6 对 2.3，第一名 9 次中 4 次对 3 次）。没有 skill 时，Opus 会写出一个干净的页面，里面放的是产品输出的固定摘要；几乎每次运行都缺少的，是访客可以拖动的主视觉，以及无脚本时也能显示的文本。每个 `frontend-design` 页面都加载了 Google Fonts，这会把每位访客的地址发送给 Google。

**成本。**使用该 skill 时，一次运行消耗的 token 是普通运行的 5 到 10 倍（每个任务取中位数），耗时 10 到 20 分钟，而普通运行是 4 到 12 分钟，因为它要构建交互式主视觉，然后在浏览器中检查。

**重跑，2026 年 12 月 3 日。**对画廊页面的设计检查发现了跳级的标题、米色页面背景、卡片单侧的色条，以及远超第一屏的主视觉面板。skill 增加了针对这四点的规则，`kit/check-page.mjs` 也会标出它们；只重跑了本 skill 这一组，其他组未改动的页面与新页面一起重新排名。出现这些问题的页面中有两个来自发票需求，因此它不再是严格的留出集。第一屏规则的第一版让页面把需要处理的行藏进“另外 3 项”，并丢掉了面板的分组；这一版排在最后，规则因此改为靠紧凑的行来放进第一屏。运行时也不再能看到 skill 的画廊（其中是用同样需求做的页面）。把 skill 的各个版本互相盲评排名（5 个中的平均名次），库存预测上不相上下（当前版本 2.1，之前最好的版本 2.0），发票核对上主视觉更长的早期版本更好（2.0 到 2.8 对 3.3）。每个需求只有 3 次运行和 3 次评审，相差不到半个名次请视为噪声。

你可以自己重跑：[`evals/`](evals/) 包含两个任务及其需求文档、数据文件和检查；[`evals/bench/`](evals/bench/) 包含运行器、盲评打分器、浏览器测量和排名脚本。它们会调用 `claude -p`，因此会消耗你的订阅额度或 API key。`--fresh` 会按上述方式运行全新安装：用 `CLAUDE_CONFIG_DIR=~/.claude-fresh claude` 登录一次，然后把该文件夹作为 `BENCH_CONFIG_DIR` 传入。

```bash
BENCH_CONFIG_DIR=~/.claude-fresh python evals/bench/run.py . --cases landing-from-brief invoice-check-from-brief --runs 3 --out bench-runs --invoke --fresh --compare ~/.claude/skills/frontend-design   # --compare is optional: other skills as extra sides
python evals/bench/grade.py . bench-runs && python evals/bench/summarize.py bench-runs
node evals/bench/measure.mjs bench-runs/landing-from-brief && node evals/bench/measure.mjs bench-runs/invoice-check-from-brief
python evals/bench/rank.py . bench-runs/landing-from-brief && python evals/bench/rank.py . bench-runs/invoice-check-from-brief
```

## 示例库

[示例库](https://mos-ks.github.io/website-building/gallery/)收录了该 skill 在基准测试中生成的全部六个页面，在线展示，未经修改，每份需求三个。可以在任意一个页面上拖动主视觉。

| Shelfwise（库存预测） | Tallymatch（发票核对，调优后编写） |
|---|---|
| [![Shelfwise，第 2 次运行](docs/gallery/shelfwise-2.jpg)](https://mos-ks.github.io/website-building/gallery/shelfwise-2/) | [![Tallymatch，第 2 次运行](docs/gallery/tallymatch-2.jpg)](https://mos-ks.github.io/website-building/gallery/tallymatch-2/) |

## 仓库内容

| 路径 | 内容 |
|---|---|
| `SKILL.md` | 工作顺序、规则、来自评审的规则、决策表、页眉、验证和上线检查 |
| `kit/` | 可复制到网站中的现成部件：`system.md`（站点体系和需求模板）、`tokens.css`、`motion.css`、`ScrubHero.tsx`、`scrub-model.ts`、`field.ts`、`scene.ts`、`theme.js`、`check-page.mjs`（横向滚动、无脚本、减弱动效、文字渐隐、标题层级、第一屏主视觉、小于 12px 的文字、米色背景和单侧色条检查，并附截图），以及计数器（`visits.py`、`geo.py`、`visits.sql`） |
| `references/sign-in.md` | 登录与身份提供方（Keycloak、Microsoft、第二因素、邮件、升级） |
| `references/performance-3d.md` | 让含 3D 或大量动效的页面保持流畅 |
| `references/tracking.md` | 无 cookie 的计数器、它的局限和替代方案 |
| `references/hosting-azure.md` | Azure 上的托管方案，附实测成本和陷阱 |
| `references/security-pass.md` | 网站公开前的攻击清单 |
| `references/skills.md` | 与本 skill 配合使用的其他 skill，按步骤列出，并说明获取方式 |
| `evals/` | 两个基准测试任务、它们的检查，以及运行、打分、测量和排名的脚本 |
| `gallery/` | 该 skill 在基准测试中生成的六个页面，通过上面的示例库链接提供访问 |
| `.claude-plugin/` | 插件和 marketplace 清单 |

## 搭配使用效果更好

`references/skills.md` 中列出的 skill（设计方向、文案、GSAP、滚动、性能、无障碍和 SEO）。都不是必需的。需要哪个，就用同样的方式安装。

## 套件的依赖要求

| 部件 | 需要 |
|---|---|
| `motion.css` | Tailwind v4 |
| `ScrubHero.tsx`、`scene.ts` | React 19；`scene.ts` 还需要 `gsap` 和 `@gsap/react` |
| `field.ts`、`theme.js` | 无 |
| `visits.py`、`geo.py` | FastAPI、SQLite、本地 DB-IP 国家数据库 |
| `check-page.mjs` | Node 18+ 以及带 Chromium 的 Playwright（`npm i -D playwright && npx playwright install chromium`） |

## 许可证

MIT。见 [LICENSE](LICENSE)。
