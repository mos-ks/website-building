# Hosting cost (Azure)

Figures are what Azure billed in Germany West Central in November 2026, without VAT. Prices change; measure again before deciding (Measure, below).

| Option | Per month | Gains | Cannot, or costs | Take it when |
|---|---|---|---|---|
| One VM behind Traefik (D2as_v7: 2 vCPU, 8 GB) | €71 for the VM, €10 data disk, €3 system disk, €3 address: about €87 | Site, API, counts and any per-customer containers on one machine; another site on it costs nothing more | Updates, backups and capacity are yours; 8 GB holds about six small containers beside the app | The site has an app, or several sites can share one machine |
| Container app, minimum 0 replicas | €0 while nobody calls; 0.5 vCPU and 1 GiB cost €1.16 a day at the active rate while it runs | Pays only for use | A first visitor waits: one app measured 29.5 s to its first byte from zero, then 0.13 s. Measure it (`curl -w %{time_starttransfer}` after more than the cooldown idle) before choosing; counts and files need storage outside the container. It pays the active rate for every second it runs | Traffic is rare and nothing calls it on a schedule |
| Container app, minimum 1 replica | 0.5 vCPU and 1 GiB: about €0.35 a day idle, €10.50 a month; 0.75 vCPU and 1.5 GiB about €16 a month | Answers at once; idle rate between requests, a quarter of the active one | Idle only while no HTTP request is open, CPU stays under 0.01 vCPU and it receives under 1,000 bytes a second | A public page that must answer at once, or anything polled more often than the cooldown |
| Static host (Azure Static Web Apps, free plan) | €0, plus cents for table storage when it counts visits | Answers at once from a global cache; nothing to run; small functions included for the counter and forms | No header-based routes: the language redirect is a small external script on the root page. Custom domains need DNS at the registrar (an apex domain needs ALIAS or A plus a TXT) | The website of any product whose app is not on an always-on server; the app then lives on its own subdomain and scales to zero |
| Managed Postgres (Flexible Server B1ms) | €17, always on | Backups and updates done for you | Paid even when idle; scale to zero is not offered | The app needs Postgres and has no server of its own |
| Image registry (Basic) | €5 to €8 | One place for images of several products | Old tags pile up; delete those no revision uses | Images are built in CI, not on the server |
| Small items | DNS zone €0.45 each, mail (Communication Services) about €0 at a few hundred mails, storage tables and file shares under €1 | | | |

| Trap | What happens | Avoid it |
|---|---|---|
| A poller and a long cooldown | A container app with minimum 0 waits out its cooldown (300 s by default, often set to 1800 s) after the last request. A caller every 15 minutes (another product's sync, an uptime check) keeps it running all day at the active rate: €35 a month for 0.5 vCPU instead of €10.50 at minimum 1 | List every scheduled caller before choosing minimum 0. If one calls more often than the cooldown, set minimum 1 |
| An open request | A stream, a long poll or a proxied request that stays open counts as work, so the replica never idles | Keep long-lived connections off a container that should idle, or accept the active rate |
| Estimates instead of the bill | Price-list sums were 20 to 30 percent off the bill (a VM's hourly rate, how long a part-time VM really runs) | Measure, below |
| Switched off, not deleted | An app with its address removed still keeps its file share, its images and its deploy job | Once its data is backed up and moved, delete the app, its storage link, its share, its images, its CI job and its docs |

## Measure

| Question | How |
|---|---|
| What does each resource cost? | Cost Management query, type ActualCost, grouped by ResourceId, daily (`az rest --method post .../providers/Microsoft.CostManagement/query?api-version=2023-11-01`). The bill lags about a day |
| What does the current setup cost a month? | The last full days times 30. The 30-day total mixes old and new setups |
| Does a container app ever idle? | Group by Meter as well: "vCPU Idle Usage" beside "vCPU Active Usage". Only active seconds means it never idles |
| Why does it not idle? | Metrics per minute: Replicas, Requests, UsageNanoCores, RxBytes. Compare with an app of the same size that does idle; then look at revisions (`az containerapp revision list --all`) for when minimum replicas and cooldown changed |
| How does the owner see it? | One overview page for all products, made from the bill and refreshed after every hosting change: the monthly total and a bar to scale with one segment per product; per product a table of resource, what it does, per month and last 30 days, with a total; shared resources in their own table; a short list of what changed and why. Say which period each figure covers, that it is without VAT, and what is left out |
