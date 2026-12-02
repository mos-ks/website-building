-- How many people read the website and what they came with (visits.py): counts per day, no cookie,
-- no address stored.

-- Views of each public page per day.
CREATE TABLE IF NOT EXISTS page_view (
    day    TEXT NOT NULL,
    path   TEXT NOT NULL,
    views  INTEGER NOT NULL,
    PRIMARY KEY (day, path)
);

-- What page views and visitors came with, one dimension at a time, per day: country, device,
-- browser, os, language for every view; entry and source for a visitor's first view of the day.
-- Never two dimensions in one row, so no row describes a person.
CREATE TABLE IF NOT EXISTS page_dim (
    day       TEXT NOT NULL,
    dim       TEXT NOT NULL,
    value     TEXT NOT NULL,
    views     INTEGER NOT NULL,
    visitors  INTEGER NOT NULL,
    PRIMARY KEY (day, dim, value)
);

-- Each day's totals.
CREATE TABLE IF NOT EXISTS visit_day (
    day       TEXT PRIMARY KEY,
    views     INTEGER NOT NULL,
    visitors  INTEGER NOT NULL
);

-- Today's visitors, as hashes made with a key that changes every day. Rows of a day that is over
-- are deleted; they exist only so that one person counts once a day.
CREATE TABLE IF NOT EXISTS visitor_today (
    day      TEXT NOT NULL,
    id_hash  TEXT NOT NULL,
    PRIMARY KEY (day, id_hash)
);
