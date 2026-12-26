<!-- errors
invalid format spec '*'
format spec '*' needs digits after '.'
format type '*' needs a number
format type '*' needs a whole number
format '*' needs an integer
format width or precision is too large
precision is not allowed for integer format '*'
sign, grouping, and '#' apply to numbers
',' grouping applies to decimal numbers
unknown integer format type '*'
unknown number format type '*'
unknown * format type '*'
padding must be exactly one character
-->
# Invalid format spec

```text
invalid format spec '…'
```

After `:` in an interpolation comes a format: alignment, width, precision, and a type letter, such as `:>8`, `:.2f`, or `:x`. This one is not valid, or is meant for another kind of value.

This causes it:

```flywheel
print "{3.14159:.f}"
```

This works:

```flywheel
print "{3.14159:.2f} {42:>6} {255:#x} {1234567:,}"
```

All parts are listed in [format specs](../language.md#format-specs).

## Messages explained here

- `format spec '…' needs digits after '.'`
- `format type '…' needs a number`
- `format type '…' needs a whole number`
- `format '…' needs an integer`
- `format width or precision is too large`
- `precision is not allowed for integer format '…'`
- `sign, grouping, and '#' apply to numbers`
- `',' grouping applies to decimal numbers`
- `unknown integer format type '…'`
- `unknown number format type '…'`
- `unknown … format type '…'`
- `padding must be exactly one character`
