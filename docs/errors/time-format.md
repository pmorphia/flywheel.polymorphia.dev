<!-- errors
'*' does not match time pattern '*'
"*" does not match the time format "*"
invalid or too long time format
invalid calendar date
date is out of range
time is out of range
time out of range
-->
# The text is not a time in this format

```text
'…' does not match time pattern '…'
```

`time.parse` reads text exactly in the form of its pattern: `%Y-%m-%d` is `2026-12-26`. Without a pattern it expects `2026-12-26T10:00:00Z`.

This causes it:

```flywheel
import time
print time.parse("26.12.2026")
```

This works:

```flywheel
import time
print time.parse("26.12.2026", "%d.%m.%Y")
```

## Messages explained here

- `"…" does not match the time format "…"`
- `invalid or too long time format`
- `invalid calendar date`
- `date is out of range`
- `time is out of range`
- `time out of range`
