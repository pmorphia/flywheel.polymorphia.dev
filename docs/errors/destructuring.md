<!-- errors
cannot destructure a tuple of * elements into * names
cannot destructure * element(s) into * name(s)
destructuring needs a tuple or array, not *
cannot destructure *
expected * values, got *
-->
# The number of names does not match

```text
cannot destructure a tuple of … elements into … names
```

`var (a, b) = pair` needs exactly one name per element. Use `_` for an element that is not needed. An array's length is checked when the program runs.

This causes it:

```flywheel
var (a, b) = [1, 2, 3]
```

This works:

```flywheel
var (a, b, _) = [1, 2, 3]
print a, b
```

## Messages explained here

- `cannot destructure … element(s) into … name(s)`
- `destructuring needs a tuple or array, not …`
- `expected … values, got …`
