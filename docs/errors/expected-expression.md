<!-- errors
expected expression, got '*'
expected an expression, got *
unexpected *
-->
# Expected an expression

```text
expected expression, got '…'
```

A value was needed here, and the next word cannot start one. An operator may be missing its right side, or a comma may be left over.

This causes it:

```flywheel
var x = 5 +* 3
```

This works:

```flywheel
var x = 5 + 3
print x
```

## Messages explained here

- `expected an expression, got …`
- `unexpected …`
