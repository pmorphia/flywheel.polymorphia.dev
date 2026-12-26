<!-- errors
type '*' cannot be nullable
'?' requires a non-void, non-nullable type
-->
# This type cannot be nullable

```text
type '…' cannot be nullable
```

`T?` means "a `T` or null". A type that is already nullable gains nothing from a second `?`, and `void` has no values.

This causes it:

```flywheel
void? n = null
```

This works:

```flywheel
int? n = 5
print n
```

## Messages explained here

- `'?' requires a non-void, non-nullable type`
