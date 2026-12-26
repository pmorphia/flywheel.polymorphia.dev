<!-- errors
unknown function '*'
unknown or unimplemented callable '*'
-->
# Unknown function

```text
unknown function '…'
```

No function with this name exists here. Check the spelling, import the module it belongs to, and write the module's name in front: `math.sqrt(2)`.

This causes it:

```flywheel
print sqrt(2.0)
```

This works:

```flywheel
import math
print math.sqrt(2.0)
```

## Messages explained here

- `unknown or unimplemented callable '…'`
