<!-- errors
assertion failed
assertion failed: *
expected *, but nothing was raised
*: expected *, got *
-->
# An assertion failed

```text
assertion failed
```

`assert` states something that must hold, and it did not. Add a message after the condition to see which value was wrong. In a test, compare with `testing.assert_equal`, which shows both values.

This causes it:

```flywheel
int count = -1
assert count >= 0
```

This works:

```flywheel
int count = 1
assert count >= 0 "count is {count}"
print "fine"
```

## Messages explained here

- `expected …, but nothing was raised`
