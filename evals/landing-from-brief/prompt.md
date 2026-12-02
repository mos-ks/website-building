---
tags: [website-building]
max_turns: 150
timeout_seconds: 2700
allowed_tools: [Read, Glob, Grep, Skill, Bash, Write, Edit]
---

can you build the landing page for our product? everything about it is in product.md, and data/stock.csv is a real export from one of our beta shops. it's a beta, people should request access with their email. put it in site/ as plain static files (no build step), the form can POST to /api/access, we'll wire the backend later. i'm away today so don't wait on questions, just pick sensible defaults and tell me what you picked.

Input files: product.md, data/stock.csv
