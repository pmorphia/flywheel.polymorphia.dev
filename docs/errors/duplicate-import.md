<!-- errors
duplicate import '*'
wildcard import collision for '*'
wildcard imports both define '*'
-->
# The same name is imported twice

```text
duplicate import '…'
```

Two imports bring in the same name. Remove one, give it an alias, or import the module without `.*` and write its name in front.

This causes it:

```flywheel
import math
import json as math
```

This works:

```flywheel
import math
import json as js
print math.sqrt(4.0), js.encode([1])
```

## Messages explained here

- `wildcard import collision for '…'`
- `wildcard imports both define '…'`
