<!-- errors
boolean string must be true, false, 1, or 0
cannot cast "*" to bool
invalid bool: "*"
-->
# Text that is not true or false

```text
boolean string must be true, false, 1, or 0
```

`bool(text)` accepts `true`, `false`, `1`, and `0`. For other words, compare the text yourself.

This causes it:

```flywheel
print bool("yes")
```

This works:

```flywheel
print bool("true")
print "yes" in ["yes", "y", "on"]
```

## Messages explained here

- `cannot cast "…" to bool`
- `invalid bool: "…"`
