<!-- errors
attribute '*' needs a value after '='
attribute '*' requires a string or number, not *
boolean attribute '*' requires bool
unquoted attribute values cannot contain *; quote the value
unterminated attribute value*
duplicate attribute '*'
invalid markup interpolation
-->
# The value of an attribute

```text
attribute '…' needs a value after '='
```

A value is text in quotes, a single word, or an expression in braces. Attributes such as `disabled` take a `bool`, and each attribute appears once.

This causes it:

```flywheel
import html.*
print <input disabled={"yes"}>
```

This works:

```flywheel
import html.*
bool off = true
print <input disabled={off} class="wide" value={5}>
```

## Messages explained here

- `attribute '…' requires a string or number, not …`
- `boolean attribute '…' requires bool`
- `unquoted attribute values cannot contain …; quote the value`
- `unterminated attribute value`
- `duplicate attribute '…'`
- `invalid markup interpolation`
