<!-- errors
SQL parameters must be numbers, bools, strings, or null
SQL parameters must be numbers, bools, strings, or null; got *
more values were given than the SQL has ? parameters
the SQL has more ? parameters than values were given
u64 values cannot be SQL parameters; SQLite integers are signed 64-bit
sqlite.database.* expects SQL and optional values
-->
# SQL parameters

```text
SQL parameters must be numbers, bools, strings, or null
```

Each `?` in the statement takes one value, in order. Values are numbers, bools, strings, or null.

This causes it:

```flywheel
import sqlite
var db = sqlite.open(":memory:")
print db.query("select ? + ?", 1)
```

This works:

```flywheel
import sqlite
var db = sqlite.open(":memory:")
print db.query("select ? + ? as sum", 1, 2)[0]["sum"]
```

Never build SQL from text that a user typed. A `?` keeps it from being read as SQL.

## Messages explained here

- `more values were given than the SQL has ? parameters`
- `the SQL has more ? parameters than values were given`
- `u64 values cannot be SQL parameters; SQLite integers are signed 64-bit`
- `sqlite.database.… expects SQL and optional values`
