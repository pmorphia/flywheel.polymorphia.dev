<!-- errors
empty interpolation
invalid interpolation expression
-->
# Empty interpolation

```text
empty interpolation
```

The braces of an interpolation must hold exactly one expression. Statements, two expressions side by side, and nothing at all are not expressions.

This causes it:

```flywheel
var a = 1
var b = 2
print "{a b}"
```

This works:

```flywheel
var a = 1
var b = 2
print "{a} {b}, {a + b}"
```

For the text `{}` itself, double the braces: `"{{}}"`.

## Messages explained here

- `invalid interpolation expression`
