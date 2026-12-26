<!-- errors
repetition count must be non-negative
negative repetition count
tuple repetition count must be non-negative
math.factorial requires a non-negative integer
places must not be negative
count() requires a non-empty search string
-->
# A count must not be negative

```text
repetition count must be non-negative
```

Repeating, `factorial`, and similar operations need a count of 0 or more. A calculation such as `width - text.length` can go below it: limit it with `math.max`.

This causes it:

```flywheel
int gap = 3 - 5
print "-" * gap
```

This works:

```flywheel
import math
int gap = 3 - 5
print "-" * math.max(gap, 0) + "|"
```

## Messages explained here

- `negative repetition count`
- `tuple repetition count must be non-negative`
- `math.factorial requires a non-negative integer`
- `places must not be negative`
- `count() requires a non-empty search string`
