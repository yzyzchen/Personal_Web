CREATE TABLE IF NOT EXISTS likes (id INTEGER PRIMARY KEY CHECK (id = 1), count INTEGER NOT NULL);
-- one row for each day ("2027-01-01") and one for all of them ("total")
CREATE TABLE IF NOT EXISTS visits (day TEXT PRIMARY KEY, count INTEGER NOT NULL);
