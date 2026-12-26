<!-- errors
class token must be non-empty and contain no whitespace
class tokens cannot be empty
class tokens cannot contain whitespace
class tokens are strings
invalid class token
-->
# Not a valid class name

```text
class token must be non-empty and contain no whitespace
```

`add_class` and its relatives take one class name at a time, without spaces. To set several at once, assign `class_name`.

This causes it:

```flywheel
import html.*
var p = <p>text</p>
p.add_class("big red")
```

This works:

```flywheel
import html.*
var p = <p>text</p>
p.add_class("big")
p.add_class("red")
print p
```

## Messages explained here

- `class tokens cannot be empty`
- `class tokens cannot contain whitespace`
- `class tokens are strings`
- `invalid class token`
