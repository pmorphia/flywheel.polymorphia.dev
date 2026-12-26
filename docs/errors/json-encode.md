<!-- errors
json.encode cannot encode *
cannot encode *
cannot encode a cycle
cannot encode a reference cycle as JSON
cannot encode a * as JSON
cannot encode an uninitialized value
this value cannot be encoded as JSON
JSON cannot represent NaN or infinity
JSON values cannot hold inf or nan ('*')
JSON nesting exceeds 256
indent must be an int
value nested too deeply*
-->
# This value cannot be written as JSON

```text
json.encode cannot encode …
```

JSON knows numbers, text, bools, null, lists, and objects. Functions, `nan`, `inf`, and objects that contain themselves have no JSON form.

This causes it:

```flywheel
import json
import math
print json.encode([1.0, math.NAN])
```

This works:

```flywheel
import json
import math
double x = math.NAN
double? safe = null if math.is_nan(x) else x
print json.encode([safe])
```

## Messages explained here

- `cannot encode …`
- `cannot encode a cycle`
- `cannot encode a reference cycle as JSON`
- `cannot encode a … as JSON`
- `cannot encode an uninitialized value`
- `this value cannot be encoded as JSON`
- `JSON cannot represent NaN or infinity`
- `JSON values cannot hold inf or nan ('…')`
- `JSON nesting exceeds 256`
- `indent must be an int`
- `value nested too deeply`
