<!-- errors
module '*' not found *
module '*' not found at *.fw
cannot find module file '*'
cannot read module '*'
cannot read module
package '*' has no module '*'
module '*' is not implemented yet (local modules are not supported)
-->
# Module not found

```text
module '…' not found …
```

No file, installed package, or library has this name. A plain `import name` looks next to the importing file, then next to the main file, then among packages and libraries. The message lists the places, and a close name if there is one.

This causes it:

```flywheel
import helprs_that_do_not_exist
```

This works:

```flywheel
import math
print math.sqrt(4.0)
```

A dot starts at the file's own folder (`import .helpers`) and `@` at the project's (`import @lib.util`). Packages are installed with `pulley install NAME`.

## Messages explained here

- `module '…' not found at ….fw`
- `cannot find module file '…'`
- `cannot read module '…'`
- `package '…' has no module '…'`
- `module '…' is not implemented yet (local modules are not supported)`
