<!-- errors
* source for '*' not found (searched *
native imports cannot be wildcards
native imports cannot be wildcards*
native wildcard imports are supported only for html and svg
library modules cannot import files
library modules cannot import native sources
* is not in the compiled module
* source for '*' not found
-->
# Importing C, C++, Rust, or Zig

```text
… source for '…' not found (searched …
```

`import c name` compiles `name.c` from the folder of the importing file or of the main file. The functions are used with the module's name in front, so `.*` does not work.

This causes it:

```flywheel
import c geometry_not_here
```

This works:

```flywheel norun
import c geometry
print geometry.area(3.0, 4.0)
```

Which types can cross is described in [native imports](../modules.md#native-imports-c-c-rust-and-zig).

## Messages explained here

- `native imports cannot be wildcards`
- `native wildcard imports are supported only for html and svg`
- `library modules cannot import files`
- `library modules cannot import native sources`
- `… is not in the compiled module`
