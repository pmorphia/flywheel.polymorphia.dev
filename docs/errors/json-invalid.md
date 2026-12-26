<!-- errors
invalid JSON at byte *
invalid JSON at offset *
invalid JSON: *
invalid JSON value
JSON number out of range
duplicate JSON object key '*'
*invalid \u escape
*invalid escape in string
*nesting is too deep
*control character in string
-->
# Invalid JSON

```text
invalid JSON at byte …
```

The text is not JSON. The message says where reading stopped, and the mistake is there or just before: single quotes, a comma after the last item, a name without quotes, or an empty text. A server may also have sent an error page.

This causes it:

```flywheel
import json
print json.parse("{{'name': 'Ann'}}")
```

This works:

```flywheel
import json
print json.parse("{{\"name\": \"Ann\"}}")["name"]
```

In a Flywheel string, `{{` is a literal brace. JSON that is part of the program reads better as a [`<json>` literal](json-literal.md).

## Messages explained here

- `invalid JSON at offset …`
- `invalid JSON: …`
- `invalid JSON value`
- `JSON number out of range`
- `duplicate JSON object key '…'`
- `…invalid \u escape`
- `…invalid escape in string`
- `…nesting is too deep`
- `…control character in string`
