<!-- errors
module '*' has no exported name '*'
module '*' has no member '*'
module * has no member '*'*
flywheel has no function '*' *
ffi has no function '*' *
exported name '*' is not a component
html has no operation *
type 'module:*' has no field '*'
-->
# The module has no such name

```text
module '…' has no exported name '…'
```

The module exists, but nothing public in it has this name. Check the spelling in the [library reference](../../stdlib/README.md), and whether a declaration of your own is `private`.

This causes it:

```flywheel
import math
print math.tau_value
```

This works:

```flywheel
import math
print math.sqrt(4.0), math.max(2, 3)
```

flywheel js runs in a web page and has a smaller library: a name that the compiler knows can be missing there.

## Messages explained here

- `module '…' has no member '…'`
- `module … has no member '…'…`
- `flywheel has no function '…' …`
- `ffi has no function '…' …`
- `exported name '…' is not a component`
- `html has no operation …`
- `type 'module:…' has no field '…'`
