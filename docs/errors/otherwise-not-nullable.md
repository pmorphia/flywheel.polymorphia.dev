<!-- errors
'otherwise' requires a nullable left operand, not *
-->
# otherwise after a value that is never null

```text
'otherwise' requires a nullable left operand, not …
```

`a otherwise b` gives `b` when `a` is null. This left side can never be null, so the fallback would never be used. Remove it, or use the operation that can return null.

This causes it:

```flywheel
int n = 5
print n otherwise 0
```

This works:

```flywheel
int? n = null
print n otherwise 0
```
