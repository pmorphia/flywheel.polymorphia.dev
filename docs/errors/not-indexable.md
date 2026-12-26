<!-- errors
indexing requires an array, tuple, or map
cannot index *
cannot index-assign *
sets have no index; iterate with one name
cannot slice *
slices pick part of a string or an array, not *
slices pick part of a string or an array, not *; convert it with array(...) first
expected a slice, got *
unsupported operand types for []: * and *
-->
# This value has no index

```text
indexing requires an array, tuple, or map
```

Square brackets read arrays, tuples, strings, and maps. A set has no order to count in, and numbers have no parts. Convert it first: `s.items()` for a set, `string(n)` for a number.

This causes it:

```flywheel
set<int> seen = {3, 1}
print seen[0]
```

This works:

```flywheel
set<int> seen = {3, 1}
print seen.items()[0], 3 in seen
```

## Messages explained here

- `cannot index …`
- `cannot index-assign …`
- `sets have no index; iterate with one name`
- `cannot slice …`
- `slices pick part of a string or an array, not …`
- `expected a slice, got …`
- `unsupported operand types for []: … and …`
