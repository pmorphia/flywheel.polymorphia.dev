<!-- errors
expected identifier
expected identifier*
expected a name, got *
expected '=' after variable name
expected a decorator name before 'function' or 'class'*
-->
# Expected a name

```text
expected identifier
```

A declaration needs a name here: letters, digits, and `_`, not starting with a digit, and not a keyword such as `end`, `match`, or `class`.

This causes it:

```flywheel
var 2nd = 5
```

This works:

```flywheel
var second = 5
print second
```

## Messages explained here

- `expected a name, got …`
- `expected '=' after variable name`
- `expected a decorator name before 'function' or 'class'…`
