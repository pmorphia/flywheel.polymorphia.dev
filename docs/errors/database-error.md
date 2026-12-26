<!-- errors
cannot open database '*': *
database is closed
empty SQL statement
expected sqlite.database
near "*": syntax error
no such table: *
no such column: *
UNIQUE constraint failed: *
NOT NULL constraint failed: *
-->
# A database error

```text
cannot open database '…': …
```

SQLite refused the statement. Its own explanation is the message: a mistake in the SQL, a table or column that does not exist, a value that breaks a rule of the table, or a file that cannot be opened.

This causes it:

```flywheel
import sqlite
var db = sqlite.open(":memory:")
db.query("select * from users")
```

This works:

```flywheel
import sqlite
var db = sqlite.open(":memory:")
db.execute("create table if not exists users (name text)")
db.execute("insert into users values (?)", "Ann")
print db.query("select * from users")[0]["name"]
```

## Messages explained here

- `database is closed`
- `empty SQL statement`
- `expected sqlite.database`
- `near "…": syntax error`
- `no such table: …`
- `no such column: …`
- `UNIQUE constraint failed: …`
- `NOT NULL constraint failed: …`
