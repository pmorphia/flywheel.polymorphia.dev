<!-- errors
unterminated interpolation
unterminated interpolation*
unterminated expression
-->
# Unterminated interpolation

```text
unterminated interpolation
```

In a string, `{` directly followed by a name or value starts an interpolation, which needs its closing `}` before the string ends. For a literal brace, write `{{`, or leave a space after it.

This causes it:

```flywheel norun
var name = "Ann"
print "Hello {name"
```

This works:

```flywheel
var name = "Ann"
print "Hello {name}"
print "a literal {{ brace"
```

## Messages explained here

- `unterminated expression`
