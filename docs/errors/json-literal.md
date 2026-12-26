<!-- errors
invalid JSON in <json> literal: *
unterminated <json> literal
unterminated <json> literal: expected </json>
-->
# Invalid JSON literal

```text
invalid JSON in <json> literal: …
```

Between `<json>` and `</json>` stands plain JSON: names and text in double quotes, no comma after the last item, no comments.

This causes it:

```flywheel
import json
var c = <json>{name: "demo",}</json>
```

This works:

```flywheel
import json
var c = <json>{"name": "demo", "ports": [80, 81]}</json>
print c["name"]
```

## Messages explained here

- `unterminated <json> literal`
