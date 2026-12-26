<!-- errors
import needs a module name
import needs a module name*
expected a module name
'@' (the project root) starts an import name
'@' (the project root) starts an import name*
write `import @lib.util`, with no '.' after '@'
write `import @lib.util`, with no '.' after '@'*
wildcard imports need a module name, not a path
wildcard imports need a module name, not a path*
wildcard imports cannot have an alias
wildcard imports cannot have an alias*
-->
# How an import is written

```text
import needs a module name
```

`import` is followed by a name with dots between folders, by `@` and a name from the project's root, or by a path in quotes. A name can get an alias with `as`, and `.*` takes over all its public names.

This causes it:

```flywheel
import math.* as m
```

This works:

```flywheel
import math as m
import html.*
print m.sqrt(4.0)
```

## Messages explained here

- `expected a module name`
- `'@' (the project root) starts an import name`
- `write 'import @lib.util', with no '.' after '@'`
- `wildcard imports need a module name, not a path`
- `wildcard imports cannot have an alias`
