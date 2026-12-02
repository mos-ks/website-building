"""The country an address belongs to, looked up on this server.

The database is DB-IP's free "IP to Country Lite" (db-ip.com, licence CC BY 4.0, which asks for
the credit the privacy policy and the operator panel give). It is a file under the data
directory that `refresh()` downloads once a month; no address ever leaves the server. The server
needs outbound HTTPS to download.db-ip.com. Wire `DATA_DIR` (a pathlib.Path) to the app. Until the file is
there, every lookup answers "" and the counts say "unknown".
"""

from __future__ import annotations

import gzip
import ipaddress
import os
import sys
import threading
import time
from pathlib import Path
from typing import Any

import httpx
import maxminddb

from .settings import DATA_DIR

SOURCE = "https://download.db-ip.com/free/dbip-country-lite-{month}.mmdb.gz"
CREDIT = "IP geolocation by DB-IP (db-ip.com), CC BY 4.0"
# DB-IP publishes a new file at the start of each month; older than this, fetch the current one.
STALE_S = 32 * 86400
# An address every copy of the database places, to tell a good download from a broken one.
PROBE = ("8.8.8.8", "US")

_lock = threading.Lock()
_reader: Any = None
_loaded_mtime = 0.0


def path() -> Path:
    return DATA_DIR / "geo" / "dbip-country-lite.mmdb"


def _open() -> Any:
    """The reader for the file as it is now; opened again when `refresh()` replaced the file."""
    global _reader, _loaded_mtime
    file = path()
    try:
        mtime = file.stat().st_mtime
    except OSError:
        return None
    with _lock:
        if _reader is None or mtime != _loaded_mtime:
            if _reader is not None:
                _reader.close()
            try:
                _reader = maxminddb.open_database(str(file), maxminddb.MODE_MEMORY)
            except (OSError, maxminddb.InvalidDatabaseError) as exc:
                print(f"geo: the country database cannot be read: {exc}", file=sys.stderr)
                _reader = None
            _loaded_mtime = mtime
        return _reader


def country(address: str) -> str:
    """The ISO code of the address's country, "" when unknown, private or not an address."""
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return ""
    if not ip.is_global:
        return ""
    reader = _open()
    if reader is None:
        return ""
    try:
        record = reader.get(str(ip))
    except ValueError:
        return ""
    return _iso(record)


def _iso(record: object) -> str:
    """The two-letter country code in a database record, or ""."""
    place = record.get("country") if isinstance(record, dict) else None
    code = place.get("iso_code") if isinstance(place, dict) else None
    return code if isinstance(code, str) and len(code) == 2 and code.isalpha() else ""


def _months(now: float) -> list[str]:
    """This month and the one before: early in a month the new file may not be out yet."""
    year, month = time.gmtime(now)[:2]
    before = (year, month - 1) if month > 1 else (year - 1, 12)
    return [f"{year:04d}-{month:02d}", f"{before[0]:04d}-{before[1]:02d}"]


def refresh(now: float | None = None, client: httpx.Client | None = None) -> str:
    """Download the current database when there is none or it is a month old. Returns what it did."""
    now = time.time() if now is None else now
    file = path()
    try:
        if now - file.stat().st_mtime < STALE_S:
            return "current"
    except OSError:
        pass
    own = client is None
    http = client or httpx.Client(timeout=60, follow_redirects=True)
    try:
        for month in _months(now):
            reply = http.get(SOURCE.format(month=month))
            if reply.status_code == 404:
                continue
            reply.raise_for_status()
            data = gzip.decompress(reply.content)
            file.parent.mkdir(parents=True, exist_ok=True)
            fresh = file.with_suffix(".new")
            fresh.write_bytes(data)
            # Only a file that answers correctly replaces the one in use.
            try:
                with maxminddb.open_database(str(fresh), maxminddb.MODE_MEMORY) as check:
                    code = _iso(check.get(PROBE[0]))
                if code != PROBE[1]:
                    raise ValueError(f"the country database of {month} placed {PROBE[0]} in {code!r}")
            except BaseException:
                fresh.unlink(missing_ok=True)
                raise
            os.replace(fresh, file)
            return f"downloaded {month}"
        return "not published"
    finally:
        if own:
            http.close()
