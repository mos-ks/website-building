# website-building

プロダクトのランディングページ向けの Claude Code スキルです。ファーストビューでプロダクトが何をするかを一文で伝え、ヒーローには訪問者が動かせるプロダクト自身の出力を置き、料金と次に起きることをサインアップボタンの横に並べます。`ui-ux-pro-max`、Anthropic の `frontend-design`、素の Claude とのブラインド順位付けで、調整に使っていないブリーフでもこのスキルのページが1位になりました。

[English](README.md) | [中文](README.zh.md) | 日本語 | [한국어](README.ko.md)

![スキルで作ったページ。訪問者が許容差をドラッグすると、請求額の合計と各請求明細が連動して変わる](docs/demo.gif)

*ベンチマークで Claude Code がこのスキルを使って作ったページです。無編集です。ほかのページは[ギャラリー](https://mos-ks.github.io/website-building/gallery/)にあります。*

## インストール

Claude Code ではプラグインとして入れます。

```
/plugin marketplace add mos-ks/website-building
/plugin install website-building@website-building
```

Claude Code、Codex、Cursor など、スキルを読み込むそのほかのエージェントには、[skills CLI](https://github.com/vercel-labs/skills) を使います。

```
npx skills add mos-ks/website-building
```

スキルフォルダに clone することもできます。

```
git clone https://github.com/mos-ks/website-building ~/.claude/skills/website-building
```

Windows PowerShell では clone 先は `$HOME\.claude\skills\website-building` です。1つのプロジェクトだけで使う場合は、そのリポジトリ内の `.claude/skills/website-building` を使います。インストール後は新しいセッションを始めてください。会話がプロダクトのサイト、ローンチページ、サイト上のモーションに関するものだと、Claude がスキルを読み込みます。`/website-building` で直接呼び出すこともできます。

## 効果はあるか

![スキルありとなしの比較](docs/with-and-without.png)

すべての実行は、デフォルト設定の新規 Claude Code インストール(Claude Opus 5.5)で行いました。設定フォルダにはログイン情報だけがあり、CLAUDE.md も他のスキルも MCP サーバーもありません。どの側でもプロンプトとツールは同じです。タスクは2つで、それぞれ短いブリーフと、ページが使う架空のデータファイルで構成され、「質問を待たないこと」と指示しています。

- **在庫予測:** 小規模店舗向けの発注予測アプリのランディングページ。スキルはこのタスクで調整しました。
- **請求書チェッカー(調整後に作成):** レストランの請求書を納品書と照合するアプリのランディングページ。スキルを固定したあとに書いたもので、下記の再実行まではスキルの変更に使っていません。

4つの側を各3回実行しました。このスキル、スキルなし、Anthropic の `frontend-design`、`ui-ux-pro-max` です。

| | チェック合格 | ブラインド順位、在庫予測 | ブラインド順位、請求書チェッカー(調整後に作成) | フォント CDN を読み込む | スマホで横スクロール | スクリプトなしで見えるテキスト |
|---|---|---|---|---|---|---|
| **website-building** | **100%** (48/48) | **1.4** (9回中6回で1位) | 2.3 (9回中3回で1位) | 6回中0回 | 6回中0回 | 99から100% |
| `ui-ux-pro-max` | 73% (35/48) | 2.0 | **1.6** (9回中4回で1位) | 6回中1回 | 6回中3回 | 55から73% |
| `frontend-design` | 69% (33/48) | 3.3 | 2.3 | 6回中6回 | 6回中2回 | 55から95% |
| スキルなし | 71% (34/48) | 3.2 | 3.8 | 6回中0回 | 6回中1回 | 63から73% |

**表の読み方。** タスクごとの8つのチェックは、このスキル自身のルール(ヒーローはプロダクトの出力であること、訪問者が動かせること、スクリプトなしで動くこと、フォント CDN を使わないこと、平易な言葉、でっち上げの主張がないこと、サインアップ後に何が起きるか)から作られています。そのため、ここで高いスコアが出るのは想定どおりです。公平なテストはブラインド順位付けです。各実行について、1人の審査員が4つのページすべてをデスクトップ画面とスマホ画面のスクリーンショットおよびテキストで、ランダムな文字を付けた状態で見て、公開するページを選ぶプロダクトの持ち主として順位を付けました。1回の判定だけではぶれるため、各実行は文字を並べ替え直して3回判定しました。表は4つ中の平均順位です(1が最良)。最後の3列は判定ではなく、ブラウザで測定した値です。

**ほかが近いところ。** 請求書のブリーフでは、`ui-ux-pro-max` の平均順位が上でした(1.6対2.3、1位は9回中4回対3回)。スキルがない場合、Opus はプロダクトの出力を固定の要約にした、きれいなページを書きます。ほとんどの実行で省かれるのは、訪問者が動かせるヒーローと、スクリプトなしで表示されるテキストです。`frontend-design` のページはすべて Google Fonts を読み込んでおり、これは訪問者ごとのアドレスを Google に送ります。

**コスト。** このスキルを使うと、1回の実行で素の実行の5から10倍のトークンを使い(タスクごとの中央値)、所要時間は4から12分に対して10から20分でした。インタラクティブなヒーローを作り、そのあとブラウザで確認するためです。

**再実行、2026年12月3日。** ギャラリーのページをデザインチェックしたところ、見出しレベルの飛び、クリーム色のページ背景、カードの片側の色帯、そして最初の画面を大きくはみ出すヒーローパネルが見つかりました。スキルにこの4つを防ぐルールを加え、`kit/check-page.mjs` がそれらを検出するようにしました。再実行したのはこのスキルの側だけで、ほかの側の変わらないページを新しいページと並べて順位を付け直しました。問題が見つかったページのうち2つは請求書のブリーフのものなので、厳密なホールドアウトではなくなりました。最初の画面に収めるルールの最初の版では、対応が必要な行を「ほか3件」の中に隠し、パネルのグループ分けを落とすページができました。この版は最下位だったため、ルールは行を密にして収める形に書き直しました。また、実行時にスキルのギャラリー(同じブリーフから作ったページ)は見えなくなりました。スキルの各版を互いに盲検で順位付けすると(5つ中の平均順位)、在庫予測では横並び(現行版2.1、以前の最良版2.0)、請求書チェッカーではヒーローが長かった以前の版のほうが上でした(2.0から2.8対3.3)。ブリーフごとに3回の実行と3回の判定なので、0.5位未満の差はノイズと読んでください。

自分で再実行できます。[`evals/`](evals/) に2つのタスク、そのブリーフ、データファイル、チェックがあります。[`evals/bench/`](evals/bench/) に実行スクリプト、ブラインド採点、ブラウザ測定、順位付けがあります。これらは `claude -p` を呼ぶため、お使いのプランまたは API キーに課金されます。`--fresh` は上記のようなクリーンインストールで実行します。`CLAUDE_CONFIG_DIR=~/.claude-fresh claude` で一度ログインし、そのフォルダを `BENCH_CONFIG_DIR` として渡してください。

```bash
BENCH_CONFIG_DIR=~/.claude-fresh python evals/bench/run.py . --cases landing-from-brief invoice-check-from-brief --runs 3 --out bench-runs --invoke --fresh --compare ~/.claude/skills/frontend-design   # --compare is optional: other skills as extra sides
python evals/bench/grade.py . bench-runs && python evals/bench/summarize.py bench-runs
node evals/bench/measure.mjs bench-runs/landing-from-brief && node evals/bench/measure.mjs bench-runs/invoice-check-from-brief
python evals/bench/rank.py . bench-runs/landing-from-brief && python evals/bench/rank.py . bench-runs/invoice-check-from-brief
```

## ギャラリー

[ギャラリー](https://mos-ks.github.io/website-building/gallery/)には、ベンチマークでスキルが作った6ページすべてが、無編集のまま動く状態で載っています。ブリーフごとに3ページです。どのページでもヒーローをドラッグできます。

| Shelfwise(在庫予測) | Tallymatch(請求書チェッカー、調整後に作成) |
|---|---|
| [![Shelfwise, run 2](docs/gallery/shelfwise-2.jpg)](https://mos-ks.github.io/website-building/gallery/shelfwise-2/) | [![Tallymatch, run 2](docs/gallery/tallymatch-2.jpg)](https://mos-ks.github.io/website-building/gallery/tallymatch-2/) |

## 中身

| パス | 内容 |
|---|---|
| `SKILL.md` | 作業の順序、ルール、レビューから得たルール、判断表、ヘッダー、検証、ローンチ時のチェック |
| `kit/` | サイトにコピーして使う部品: `system.md`(サイトのシステムとブリーフのテンプレート)、`tokens.css`、`motion.css`、`ScrubHero.tsx`、`scrub-model.ts`、`field.ts`、`scene.ts`、`theme.js`、`check-page.mjs`(横スクロール、スクリプトなし、reduced-motion、テキストのフェード、見出しレベル、最初の画面に収まるヒーロー、12px未満の文字、クリーム色の背景、片側の色帯のチェックとスクリーンショット)、およびカウンター(`visits.py`、`geo.py`、`visits.sql`) |
| `references/sign-in.md` | サインインと ID プロバイダー(Keycloak、Microsoft、第2要素、メール、アップグレード) |
| `references/performance-3d.md` | 3D や重いモーションのあるページを滑らかに保つ方法 |
| `references/tracking.md` | Cookie を使わないカウンター、その限界、代替案 |
| `references/hosting-azure.md` | Azure でのホスティングの選択肢。実測コストと落とし穴つき |
| `references/security-pass.md` | サイトを公開する前の攻撃リスト |
| `references/skills.md` | このスキルと併用する他のスキル。ステップ別と入手先 |
| `evals/` | 2つのベンチマークタスク、そのチェック、実行、採点、測定、順位付けのスクリプト |
| `gallery/` | ベンチマークでスキルが作った6ページ。上のギャラリーのリンクで公開 |
| `.claude-plugin/` | プラグインとマーケットプレイスのマニフェスト |

## 併用するとよいもの

`references/skills.md` に挙げたスキルです(デザインの方向性、コピー、GSAP、スクロール、パフォーマンス、アクセシビリティ、SEO)。どれも必須ではありません。使いたいものを同じ方法でインストールしてください。

## キットの要件

| 部品 | 必要なもの |
|---|---|
| `motion.css` | Tailwind v4 |
| `ScrubHero.tsx`, `scene.ts` | React 19。`scene.ts` はさらに `gsap` と `@gsap/react` |
| `field.ts`, `theme.js` | なし |
| `visits.py`, `geo.py` | FastAPI、SQLite、ローカルの DB-IP 国データベース |
| `check-page.mjs` | Node 18+ と Chromium 入りの Playwright(`npm i -D playwright && npx playwright install chromium`) |

## ライセンス

MIT。[LICENSE](LICENSE) を参照してください。
