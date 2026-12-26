<!-- errors
type:DatabaseError
-->
# DatabaseError

SQLite could not run a statement. The message is SQLite's own. See [a database error](database-error.md).

For example:

```flywheel
import sqlite
var db = sqlite.open(":memory:")
try
    db.execute("drop table missing")
catch DatabaseError e
    print e.message
end
```
