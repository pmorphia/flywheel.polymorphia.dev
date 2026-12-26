<!-- errors
missing JSON field '*'
missing JSON field '*' for *
missing field "*" for *
missing key "*"
-->
# The JSON object has no such field

```text
missing JSON field '…'
```

The object does not contain this name. Test with `json.has`, or read with `json.get`. For a class decoded from JSON, give fields that may be absent a default.

This causes it:

```flywheel
import json
var user = json.parse("{{\"name\": \"Ann\"}}")
print user["email"]
```

This works:

```flywheel
import json
var user = json.parse("{{\"name\": \"Ann\"}}")
if json.has(user, "email") do
    print user["email"]
else
    print "no email"
end
```

## Messages explained here

- `missing field "…" for …`
- `missing key "…"`
