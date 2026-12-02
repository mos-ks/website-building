"""How people read the website: page views, visitors and what they came with, per day, counted here.

No cookie, no script on the page and no outside service. Each time the server sends a public
page it adds one to that page's count for the day, and one to the day's count of each thing the
request says about its reader: the country (from the address, looked up on this server by
geo.py), the kind of device, the browser, the operating system and the language. A visitor's
first page of the day also counts where they arrived and where they came from (the other site's
host, or the source and campaign of a tagged link).

Every count is a daily total of one thing at a time: nothing stores which country, browser and
page went together, so no row describes a person. To tell visitors apart within a day the server
keeps a hash of the address and the browser's name, made with a key that is different every day
and is never stored (an HMAC of the app's secret and the date). The address itself is not kept,
the hashes of a day are deleted when the day is over, and yesterday's hash of a person cannot be
matched with today's. Say the same in the privacy policy (legitimate interest, no profile), with
the geolocation database's credit.

Wire these to the app (the imports below):
- `session()`: a context manager yielding an sqlite3.Connection with `row_factory = sqlite3.Row`.
- `SECRET`: the app's secret key as bytes, `PUBLIC_URL`: the site's own address.
- `client_ip(request)`: the visitor's address as the trusted proxy reports it.
- A `user` table with `created_at` and `approved_at` (epoch seconds) for the registration
  figures; drop those lines from `summary()` if the site has no registration.
Run `visits.sql` as a migration. Call `record()` where a public HTML page is served (after any
language redirect: the redirect is not a page view), `clear()` from a daily job, `geo.refresh()`
from a job every few hours, and `summary()` from an operator endpoint.
"""

from __future__ import annotations

import hashlib
import hmac
import ipaddress
import re
import sqlite3
import sys
import time
from typing import Any
from urllib.parse import urlsplit

from fastapi import Request

from . import geo
from .db import session
from .deps import client_ip
from .settings import PUBLIC_URL, SECRET

# Programs that fetch pages are not readers. Whatever names itself one of these is not counted.
# Headless Chromium says "HeadlessChrome": test counting with a normal browser user agent.
_MACHINES = re.compile(
    r"bot|crawl|spider|slurp|preview|monitor|uptime|pingdom|lighthouse|pagespeed|headless|curl|wget|"
    r"python|httpx|go-http|java/|okhttp|axios|node-fetch|scrapy|feed|facebookexternalhit|embedly|"
    r"whatsapp|telegram|discord|slack|skype",
    re.IGNORECASE,
)
# A program that passes as a browser still shows itself by its pace: views past this many an hour
# from one network are served, not counted. Kept in memory, so per process: with several workers,
# move it to the shared store.
PACE_PER_HOUR = 300
_pace: dict[str, int] = {}
_pace_hour = 0
PATH_MAX = 200
HOST_MAX = 100
TAG_MAX = 40
# How long the daily counts are kept.
KEEP_DAYS = 400
UNKNOWN = "unknown"
# What is counted for every page view, and what only for a visitor's first page of the day.
EVERY_VIEW = ("country", "device", "browser", "os", "language")
FIRST_VIEW = ("entry", "source")
DIMENSIONS = EVERY_VIEW + FIRST_VIEW


def day_of(now: float) -> str:
    return time.strftime("%Y-%m-%d", time.gmtime(now))


def _day_key(day: str) -> bytes:
    """The day's key: derived from the secret and the date, never stored."""
    return hmac.new(SECRET, f"visits:{day}".encode(), hashlib.sha256).digest()


def _visitor(day: str, request: Request) -> str:
    key = _day_key(day)
    who = f"{client_ip(request)}|{request.headers.get('user-agent', '')}"
    return hmac.new(key, who.encode(), hashlib.sha256).hexdigest()[:32]


def _referrer(request: Request) -> str:
    """The site a visitor came from, by host only; empty for none, for this site and for nonsense."""
    raw = request.headers.get("referer", "")
    if not raw:
        return ""
    try:
        host = (urlsplit(raw).hostname or "").lower()
    except ValueError:
        return ""
    ours = (urlsplit(PUBLIC_URL).hostname or "").lower()
    if not host or host == ours or host.endswith(f".{ours}") or len(host) > HOST_MAX:
        return ""
    return host


def _tag(value: str) -> str:
    """A campaign tag as it may be stored: lower case, letters, digits and . _ - only."""
    return re.sub(r"[^a-z0-9._-]", "", value.lower())[:TAG_MAX]


def source(request: Request) -> str:
    """Where a visitor came from: a tagged link's source (and campaign), the other site, or direct."""
    tagged = _tag(request.query_params.get("utm_source", ""))
    if tagged:
        campaign = _tag(request.query_params.get("utm_campaign", ""))
        return f"{tagged} / {campaign}" if campaign else tagged
    return _referrer(request) or "direct"


def agent(user_agent: str) -> tuple[str, str, str]:
    """The kind of device, the browser and the operating system a browser names, by family only."""
    ua = user_agent
    if re.search(r"iPad|Tablet|PlayBook|Silk|Kindle", ua) or ("Android" in ua and "Mobile" not in ua):
        device = "tablet"
    elif re.search(r"Mobi|iPhone|iPod|Android|Windows Phone", ua):
        device = "phone"
    else:
        device = "desktop"
    if "Edg/" in ua or "EdgA/" in ua or "EdgiOS/" in ua:
        browser = "Edge"
    elif "OPR/" in ua or "Opera" in ua:
        browser = "Opera"
    elif "SamsungBrowser/" in ua:
        browser = "Samsung Internet"
    elif "Firefox/" in ua or "FxiOS/" in ua:
        browser = "Firefox"
    elif "Chrome/" in ua or "CriOS/" in ua or "Chromium/" in ua:
        browser = "Chrome"
    elif "Safari/" in ua:
        browser = "Safari"
    else:
        browser = "other"
    if re.search(r"iPhone|iPad|iPod", ua):
        system = "iOS"
    elif "Android" in ua:
        system = "Android"
    elif "CrOS" in ua:
        system = "ChromeOS"
    elif "Windows" in ua:
        system = "Windows"
    elif "Macintosh" in ua or "Mac OS X" in ua:
        system = "macOS"
    elif "Linux" in ua:
        system = "Linux"
    else:
        system = "other"
    return device, browser, system


def language(accept_language: str) -> str:
    """The first language the browser asks for, as its two- or three-letter code."""
    first = accept_language.split(",")[0].split(";")[0].strip().lower()
    code = first.split("-")[0]
    return code if re.fullmatch(r"[a-z]{2,3}", code) else UNKNOWN


def describe(request: Request, path: str) -> dict[str, str]:
    """Everything a page view is counted under."""
    device, browser, system = agent(request.headers.get("user-agent", ""))
    return {
        "country": geo.country(client_ip(request)) or UNKNOWN,
        "device": device,
        "browser": browser,
        "os": system,
        "language": language(request.headers.get("accept-language", "")),
        "entry": path,
        "source": source(request),
    }


def network(address: str) -> str:
    """One visitor's network: an IPv4 address as it is, an IPv6 address as its /64 (one household)."""
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return ""
    return str(ipaddress.ip_network(f"{ip}/64", strict=False)) if ip.version == 6 else str(ip)


def _too_fast(request: Request, now: float) -> bool:
    global _pace_hour
    hour = int(now // 3600)
    if hour != _pace_hour:
        _pace.clear()
        _pace_hour = hour
    key = network(client_ip(request))
    _pace[key] = _pace.get(key, 0) + 1
    return _pace[key] > PACE_PER_HOUR


def record(request: Request, path: str, now: float | None = None) -> None:
    """Count one view of a public page. Never raises: a page is sent whether or not it was counted."""
    agent_name = request.headers.get("user-agent", "")
    if request.method != "GET" or not agent_name or _MACHINES.search(agent_name) or len(path) > PATH_MAX:
        return
    # A prefetch has shown the page to nobody. A prerender ("prefetch;prerender") is counted:
    # Chromium browsers prerender a typed address or a bookmark, and showing it later sends no
    # request, so this is the only one the server sees of that visit.
    purpose = f"{request.headers.get('sec-purpose', '')} {request.headers.get('purpose', '')}".lower()
    if "prefetch" in purpose and "prerender" not in purpose:
        return
    # A browser that asks not to be tracked (Global Privacy Control, Do Not Track) is not counted.
    if request.headers.get("sec-gpc") == "1" or request.headers.get("dnt") == "1":
        return
    now = time.time() if now is None else now
    if _too_fast(request, now):
        return
    day = day_of(now)
    facts = describe(request, path)
    try:
        with session() as conn:
            conn.execute(
                "INSERT INTO page_view (day, path, views) VALUES (?, ?, 1) "
                "ON CONFLICT (day, path) DO UPDATE SET views = views + 1",
                (day, path),
            )
            new = conn.execute(
                "INSERT OR IGNORE INTO visitor_today (day, id_hash) VALUES (?, ?)", (day, _visitor(day, request))
            ).rowcount
            conn.execute(
                "INSERT INTO visit_day (day, views, visitors) VALUES (?, 1, ?) "
                "ON CONFLICT (day) DO UPDATE SET views = views + 1, visitors = visitors + ?",
                (day, new, new),
            )
            counted = EVERY_VIEW + (FIRST_VIEW if new else ())
            conn.executemany(
                "INSERT INTO page_dim (day, dim, value, views, visitors) VALUES (?, ?, ?, 1, ?) "
                "ON CONFLICT (day, dim, value) DO UPDATE SET views = views + 1, visitors = visitors + ?",
                [(day, dim, facts[dim], new, new) for dim in counted],
            )
            conn.commit()
    except sqlite3.Error as exc:
        print(f"visits: a page view was not counted: {exc}", file=sys.stderr)


def clear(conn: sqlite3.Connection, now: float) -> int:
    """Delete the visitor hashes of days that are over, and counts older than KEEP_DAYS. Returns the hashes deleted."""
    today = day_of(now)
    gone = conn.execute("DELETE FROM visitor_today WHERE day < ?", (today,)).rowcount
    oldest = day_of(now - KEEP_DAYS * 86400)
    for table in ("page_view", "page_dim", "visit_day"):
        conn.execute(f"DELETE FROM {table} WHERE day < ?", (oldest,))  # noqa: S608 - fixed names
    return int(gone)


def summary(conn: sqlite3.Connection, days: int, now: float | None = None) -> dict[str, Any]:
    """The last `days` days, today included: each day's views, visitors and registrations, and what they came with."""
    now = time.time() if now is None else now
    since = day_of(now - (days - 1) * 86400)
    known = {
        r["day"]: r
        for r in conn.execute("SELECT day, views, visitors FROM visit_day WHERE day >= ? ORDER BY day", (since,))
    }
    start = time.mktime(time.strptime(since, "%Y-%m-%d")) - time.timezone
    joined: dict[str, int] = {}
    let_in: dict[str, int] = {}
    for r in conn.execute("SELECT created_at, approved_at FROM user WHERE created_at >= ?", (start,)):
        joined[day_of(r["created_at"])] = joined.get(day_of(r["created_at"]), 0) + 1
        if r["approved_at"] is not None:
            let_in[day_of(r["approved_at"])] = let_in.get(day_of(r["approved_at"]), 0) + 1
    series = []
    for back in range(days - 1, -1, -1):
        day = day_of(now - back * 86400)
        row = known.get(day)
        series.append(
            {
                "day": day,
                "views": row["views"] if row else 0,
                "visitors": row["visitors"] if row else 0,
                "registrations": joined.get(day, 0),
            }
        )
    dims: dict[str, list[dict[str, Any]]] = {dim: [] for dim in DIMENSIONS}
    for r in conn.execute(
        "SELECT dim, value, SUM(views) AS views, SUM(visitors) AS visitors FROM page_dim WHERE day >= ? "
        "GROUP BY dim, value ORDER BY visitors DESC, views DESC, value",
        (since,),
    ):
        if r["dim"] in dims:
            dims[r["dim"]].append({"value": r["value"], "views": r["views"], "visitors": r["visitors"]})
    return {
        "days": series,
        "views": sum(d["views"] for d in series),
        # Visitors are told apart within a day only, so this is visits by day, added up.
        "visitors": sum(d["visitors"] for d in series),
        "registrations": sum(d["registrations"] for d in series),
        "approved": sum(n for day, n in let_in.items() if day >= since),
        "pages": [
            {"path": r["path"], "views": r["views"]}
            for r in conn.execute(
                "SELECT path, SUM(views) AS views FROM page_view WHERE day >= ? "
                "GROUP BY path ORDER BY views DESC, path",
                (since,),
            )
        ],
        "dims": dims,
        "credit": geo.CREDIT,
    }
