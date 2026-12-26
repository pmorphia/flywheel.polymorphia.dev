<!-- errors
'*' is not a valid module name; add `as name`
cannot name the module imported from "*"; add `as name`
-->
# The import needs a name

```text
'…' is not a valid module name; add `as name`
```

A file imported by path is used by its file name, and this one is not a valid name, for example because of a `-`. Choose one with `as`.

This causes it:

```flywheel
import "lib/my-colors.fw"
```

This works:

```flywheel
import math as numbers
print numbers.sqrt(9.0)
```

What to do:

- Write `import "lib/my-colors.fw" as colors`, then use `colors.red`.

## Messages explained here

- `cannot name the module imported from "…"; add 'as name'`
