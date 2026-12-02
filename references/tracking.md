# Tracking

The default is `kit/visits.py`: it counts on the server while it sends a page. Nothing is stored in the browser, so no cookie and no banner.

On a static host the same method runs in the host's own functions (Azure Static Web Apps includes them on the free plan): the page sends `navigator.sendBeacon('/api/visit', ...)` with path, query and referrer as `text/plain` JSON, the function reads country, browser and language from the request and writes the daily totals to the product's own table storage (cents a month). Same origin, so `connect-src 'self'` holds and no CORS. A beacon is a script, so a blocker may stop it, and pages read without script are not counted. Look the country up inside the function or leave it out; never send addresses to an outside service. Never let the beacon reach the app's container: it would start it on every visit.

| Part | How |
|---|---|
| Page views | Each public page sent adds 1 to that page's count for the day |
| Visitors | HMAC-SHA256 of address and user agent, keyed with the secret and the date (the key is never stored). A new hash in today's table is a new visitor; the table is emptied when the day ends, and a person's hash differs every day |
| Country | The address looked up in a local DB-IP database; the address is not stored or sent anywhere |
| Device, browser, system, language | From the request headers, by family only; the user agent itself is not stored |
| Source, entry page | Once per visitor and day: referrer host or utm tag, and the first page |
| Storage | One daily total per item, never two items in one row, so no row describes a person |

| Advantage | Why |
|---|---|
| No consent banner | Nothing is read from or written to the device, no profile across days (legitimate interest; the privacy policy says so) |
| Counts everyone | Ad blockers and blocked scripts do not hide visits, since there is no script |
| No third party | No data leaves the server; no outside service, no cost, no script on the page |
| Fast and simple | No beacon or script to load; a few SQLite upserts per page |

| Cannot | Consequence |
|---|---|
| Recognise a visitor across days | "Visitors" is visits per day, added up; no returning-visitor figure, no retention |
| Tell apart people behind one address with the same browser | An office counts as one visitor per day |
| See what happens on the page | No scroll depth, clicks or time on page; only which pages were sent |
| Follow a path or a funnel per person | Registrations and approvals are daily totals beside the visits, not linked to them |
| Catch every bot | Programs that name themselves are dropped, and so is a disguised one past 300 views an hour; a slow one that pretends to be a browser counts (see Bots) |
| Count pages served from a cache or CDN | Only requests that reach the server count |

## Bots

A request names its program in the `User-Agent` header. Honest bots put their name there; the counter drops every request whose agent matches `_MACHINES` and every request without one.

| Program | User-Agent (shortened) |
|---|---|
| Search engine | `Googlebot/2.1 (+http://www.google.com/bot.html)`, `bingbot/2.0` |
| AI crawler | `GPTBot/1.2`, `ClaudeBot/1.0` |
| Link preview | `LinkedInBot/1.0`, `facebookexternalhit/1.1`, `Slackbot`, `WhatsApp/2` |
| Script or tool | `curl/8.5`, `python-requests/2.32`, `Go-http-client/2.0` |
| Automated browser | `HeadlessChrome/142` |
| A person | `Mozilla/5.0 (Windows NT 10.0; ...) Chrome/142 ... Edg/142` |

The header is text the sender chooses: a scraper that copies a browser's line counts as a person. What still gives it away:

| Signal | Use |
|---|---|
| Pace | The kit's default: views past `PACE_PER_HOUR` (300) an hour from one network are served, not counted. An IPv6 /64 is one network |
| Data-centre addresses | Possible with a list of cloud ranges (AWS, Azure, GCP publish theirs); more upkeep than a visit count is worth |
| Missing browser headers | No `Accept-Language`, no `Sec-Fetch-*`; weak, scripts add them easily |
| No assets loaded | Only with a beacon, which a script that fetches HTML never sends |
| Verified search engines | Reverse DNS of the address ends in google.com or search.msn.com; only needed to tell a real Googlebot from a fake one |

| Pitfall | Do this |
|---|---|
| Edge and Chrome prerender a typed address or bookmark (`Sec-Purpose: prefetch;prerender`); opening it later sends no request | On the server, count a prerender and drop only a plain prefetch. In a beacon, wait for `prerenderingchange` when `document.prerendering` is true; a beacon sent while prerendering carries `Sec-Purpose` and is dropped |
| A page the browser keeps in its cache is shown without a request | Send pages with `Cache-Control: no-cache`; hashed assets stay immutable |
| Your own checks with curl or a test browser count as visits | Check with a user agent the counter drops (curl's own), or expect them in the totals |

Alternatives, when the limits above matter:

| Option | Gains | Costs |
|---|---|---|
| Self-hosted script without cookies (Umami, Plausible CE, Matomo in cookieless mode) | Clicks and events, time on page, a ready dashboard | A script on the page that ad blockers stop (many in a technical audience); one more service to run and update |
| Server log analysis (GoAccess on the proxy's access log) | No code in the app | Logs hold full addresses, so they need a short retention and a privacy note; bot noise; no registrations beside the visits |
| Cookie-based analytics (Matomo with cookies, Google Analytics 4) | Returning visitors, funnels per person, retention | Consent banner required (TTDSG section 25, GDPR); data lost from everyone who declines; GA4 sends data to Google in the US |
| Hosted cookieless (Plausible Cloud, Fathom, Simple Analytics) | No operation | A third party processes visits (contract and privacy note), monthly cost, still a blockable script |
| Product events after sign-in (own table, or PostHog self-hosted) | Funnels and retention per account inside the product | Only for signed-in users; name it in the privacy policy and terms |

The order we follow: server counts (or the static host's function) for the public site; product events inside the signed-in app when funnels are needed; a cookie and a banner only when the owner decides the extra figures are worth losing the visitors who decline.
