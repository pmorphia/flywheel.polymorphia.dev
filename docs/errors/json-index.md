<!-- errors
JSON array index out of bounds
JSON index * out of range
invalid JSON index
cannot index this JSON value with that key
-->
# JSON index out of bounds

```text
JSON array index out of bounds
```

The array has fewer items, or a name was used on an array, or a number on an object. `json.length` tells how many items there are.

This causes it:

```flywheel
import json
var list = json.parse("[1, 2]")
print list[2]
```

This works:

```flywheel
import json
var list = json.parse("[1, 2]")
for item in json.items(list) do
    print item
end
print list[json.length(list) - 1]
```

## Messages explained here

- `JSON index … out of range`
- `invalid JSON index`
- `cannot index this JSON value with that key`
