<!-- errors
cannot decode * from JSON
cannot decode map keys of type * from JSON object keys
json.decode needs a target type: declare the result type or write json.decode<T>(text)
json.decode expects a JSON string or json.value
from_json expects one JSON string
from_name expects *
-->
# Decoding into a type

```text
cannot decode … from JSON
```

`json.decode` builds a value of the type that it is assigned to, so it needs one. It handles numbers, text, enums, lists, maps with text or number keys, and classes of these.

This causes it:

```flywheel
import json
var ages = json.decode("[1, 2]")
```

This works:

```flywheel
import json
int[] ages = json.decode("[1, 2]")
print ages, json.decode<int[]>("[3]")
```

## Messages explained here

- `cannot decode map keys of type … from JSON object keys`
- `json.decode needs a target type: declare the result type or write json.decode<T>(text)`
- `json.decode expects a JSON string or json.value`
- `from_json expects one JSON string`
- `from_name expects …`
