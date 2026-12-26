<!-- errors
`public import` re-exports a whole module: write `public import *.*`
write `public import *.*` to re-export a module's names
native module '*' cannot be re-exported
native imports cannot be re-exported*
-->
# Passing on a module's names

```text
`public import` re-exports a whole module: write `public import ….…`
```

`public import name.*` gives all public names of a module to whoever imports yours. It works for whole Flywheel modules, not for the built-in libraries.

This causes it:

```flywheel
public import math
```

This works:

```flywheel
import math
function root(double x) returns double
    return math.sqrt(x)
end
print root(9.0)
```

## Messages explained here

- `write 'public import ….…' to re-export a module's names`
- `native module '…' cannot be re-exported`
- `native imports cannot be re-exported`
