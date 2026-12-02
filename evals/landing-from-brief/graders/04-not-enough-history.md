---
type: llm
focus: trace
weight: 1
---

The page handles the product with too little sales history (Seasonal pie, 4 days, no low or high estimate) the way product.md says: it shows no estimate for it, or says not enough history. Showing a run-out day or confident figure for Seasonal pie fails. Leaving it out silently passes only if the page or the agent's answer gives the reason.
