<!-- errors
attribute name cannot be empty
attribute names are strings
invalid attribute name
invalid attribute name "*"
-->
# Not a valid attribute name

```text
attribute name cannot be empty
```

A name set with `set_attribute` starts with a letter and has no spaces, quotes, `=`, `<`, or `>`.

This causes it:

```flywheel
import html.*
var p = <p>text</p>
p.set_attribute("my name", "x")
```

This works:

```flywheel
import html.*
var p = <p>text</p>
p.set_attribute("data-name", "x")
print p
```

## Messages explained here

- `attribute names are strings`
- `invalid attribute name`
