<!-- errors
cogwheel entry '*' is not *
set needs a section, not a selectorAll view
save needs a path for a document that was not read from a file
no section *
-->
# A setting is missing or has the wrong form

```text
cogwheel entry '…' is not …
```

The `.cw` file has another kind of value than the program asks for. Correct the entry, or read it as text and convert it yourself.

This causes it:

```flywheel
import cogwheel
var config = cogwheel.parse("> port = eighty\n")
print config.get_int("port")
```

This works:

```flywheel
import cogwheel
var config = cogwheel.parse("> port = 80\n")
print config.get_int("port")
```

## Messages explained here

- `set needs a section, not a selectorAll view`
- `save needs a path for a document that was not read from a file`
