<!-- errors
expected exponent digits
floating literal out of range
misplaced '_' in number '*'
-->
# Malformed number

```text
expected exponent digits
```

A number with an exponent needs digits after the `e`, and must fit a `double` (up to about `1.8e308`).

This causes it:

```flywheel
var big = 1e999
```

This works:

```flywheel
var big = 1e300
var small = 2.5E-3
print big, small
```

## Messages explained here

- `floating literal out of range`
- `misplaced '_' in number '…'`
