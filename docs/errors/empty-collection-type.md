<!-- errors
empty arrays require an expected array type
empty maps require an expected map type
empty collection needs an explicit element type
empty collection casts need an expected type or explicit type arguments
empty set() needs an expected type or set<T>()
collection item needs a concrete type
collection and Result payloads cannot be void
set() expects *
-->
# The type of an empty collection

```text
empty arrays require an expected array type
```

`[]` and `{}` say nothing about what they will hold. Declare the variable with its type.

This causes it:

```flywheel
var xs = []
xs.push(1)
```

This works:

```flywheel
int[] xs = []
map<string, int> counts = {}
xs.push(1)
print xs, counts
```

## Messages explained here

- `empty maps require an expected map type`
- `empty collection needs an explicit element type`
- `empty collection casts need an expected type or explicit type arguments`
- `empty set() needs an expected type or set<T>()`
- `collection item needs a concrete type`
- `collection and Result payloads cannot be void`
- `set() expects …`
