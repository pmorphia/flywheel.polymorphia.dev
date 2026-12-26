<!-- errors
visibility requires a declaration
visibility requires a declaration*
visibility applies to declarations, not imports
visibility applies to declarations, not imports*
-->
# public and private belong to declarations

```text
visibility requires a declaration
```

`public` and `private` go before a function, class, enum, component, or variable at the top level of a file. An import can only be made public as `public import name.*`.

This causes it:

```flywheel
private import math
```

This works:

```flywheel
import math
private function half(double x) returns double
    return x / 2
end
print half(math.PI)
```

## Messages explained here

- `visibility applies to declarations, not imports`
