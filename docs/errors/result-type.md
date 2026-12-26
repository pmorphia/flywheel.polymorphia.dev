<!-- errors
Result.ok/error requires an expected Result<T,E> type
use Result.ok(value) or Result.error(value)
-->
# Result needs to know its type

```text
Result.ok/error requires an expected Result<T,E> type
```

`Result.ok(1)` says nothing about the type of a possible error. Declare it, as the function's return type or the variable's type.

This causes it:

```flywheel
var r = Result.ok(1)
```

This works:

```flywheel
Result<int, string> r = Result.ok(1)
print r.is_ok, r.unwrap()
```

## Messages explained here

- `use Result.ok(value) or Result.error(value)`
