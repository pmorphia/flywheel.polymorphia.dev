<!-- errors
expected JSON *
not a bool
not a number
not a string
JSON integer out of range or non-integral
unknown * member "*"
expected an object for *
expected * items*
json.items needs an array or object
json.keys needs an object
json.at needs an array and an int index
json.get needs an object and a string key
only JSON arrays and objects can be iterated
* expects a json.value
expected json.parse result
-->
# The JSON value has another type

```text
expected JSON …
```

The value at this place is, for example, text where a number was asked for. `json.kind(value)` tells what it is. A number in quotes is a string.

This causes it:

```flywheel
import json
var item = json.parse("{{\"price\": \"12\"}}")
print json.as_int(item["price"])
```

This works:

```flywheel
import json
var item = json.parse("{{\"price\": \"12\"}}")
print json.kind(item["price"]), int(json.as_string(item["price"]))
```

## Messages explained here

- `not a number`
- `not a string`
- `JSON integer out of range or non-integral`
- `unknown … member "…"`
- `expected an object for …`
- `expected … items`
- `json.items needs an array or object`
- `json.keys needs an object`
- `json.at needs an array and an int index`
- `json.get needs an object and a string key`
- `only JSON arrays and objects can be iterated`
- `… expects a json.value`
- `expected json.parse result`
