<!-- errors
lambda parameters cannot have defaults
lambda parameters cannot have defaults*
lambda parameters cannot be void
function parameters cannot be void
-->
# Parameters of a lambda

```text
lambda parameters cannot have defaults
```

A lambda's parameters need a type and cannot have default values, because a caller sees only its function type. No parameter can be `void`.

This causes it:

```flywheel
var f = function(int x = 2) => x * 2
```

This works:

```flywheel
var f = function(int x) => x * 2
print f(2)
```

## Messages explained here

- `lambda parameters cannot be void`
- `function parameters cannot be void`
