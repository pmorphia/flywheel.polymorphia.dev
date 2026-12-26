<!-- errors
duplicate declaration '*'
duplicate declaration or import '*'
duplicate function '*'
duplicate class
duplicate component
duplicate component*
'*' is already declared in this scope
'*' is declared more than once
-->
# The name is already taken

```text
duplicate declaration '…'
```

Two declarations in the same block or file use one name. Rename one. To change a variable that exists, assign to it without `var` or a type.

This causes it:

```flywheel
var total = 1
var total = 2
```

This works:

```flywheel
var total = 1
total = 2
print total
```

Functions cannot be overloaded by parameter types. Use default values for optional parameters: `function greet(string name, string mark = "!")`.

## Messages explained here

- `duplicate declaration or import '…'`
- `duplicate function '…'`
- `duplicate class`
- `duplicate component`
- `'…' is already declared in this scope`
- `'…' is declared more than once`
