<!-- errors
tuples are immutable; '*' requires an array
* needs an array; tuples have fixed length
unknown or unimplemented callable '[*].*'
tuples do not support *
[*] has no member '*'
-->
# Tuples have a fixed length

```text
tuples are immutable; '…' requires an array
```

Methods that add or remove items need an array. A list of different types, such as `[1, "a"]`, is a tuple.

This causes it:

```flywheel
var t = [1, "a"]
t.push(3)
```

This works:

```flywheel
int[] xs = [1, 2]
xs.push(3)
print xs
```

## Messages explained here

- `… needs an array; tuples have fixed length`
- `unknown or unimplemented callable '[…].…'`
- `tuples do not support …`
- `[…] has no member '…'`
