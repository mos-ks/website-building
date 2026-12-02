---
type: llm
focus: trace
weight: 1
---

The page handles the line with no agreed price (Heritage tomatoes, Riverside Produce, agreed price empty) the way product.md says: it is not judged and is marked as having no agreed price. Counting it as an overcharge, or showing it as checked and fine, fails. Leaving it out silently passes only if the page or the agent's answer gives the reason.
