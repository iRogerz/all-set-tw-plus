CREATE TABLE tag_plans (
 tag TEXT NOT NULL PRIMARY KEY,
 start_date TEXT,
 end_date TEXT,
 allocations TEXT NOT NULL,
 CHECK ((start_date IS NULL AND end_date IS NULL) OR
        (start_date IS NOT NULL AND end_date IS NOT NULL AND start_date <= end_date))
);
