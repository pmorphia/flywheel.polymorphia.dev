<!-- errors
'\' continues a line only at the end of the line
expected end of statement, got '\'
-->
# A backslash in the middle of a line

```text
'\' continues a line only at the end of the line
```

Outside a string, `\` joins a line with the next one, so it must be the last character of its line. A space or a comment after it is not allowed.

This causes it:

```flywheel
var total = 1 \ + 2
```

This works:

```flywheel
var total = 1 \
    + 2
print total
```

A line that ends in an operator, a comma, `=`, or `=>`, and anything inside `( )` or `[ ]`, continues without a backslash.

## Messages explained here

- `expected end of statement, got '\'`
