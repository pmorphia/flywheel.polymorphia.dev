<!-- errors
cannot load library '*'*
symbol '*' not found in the library
-->
# The native library was not found

```text
cannot load library '…'…
```

The system has no library with this name, or it has no function with that name. Give a full path, or the short name without `lib` and the ending: `"m"` for `libm.so.6`.

This causes it:

```flywheel
import ffi
var lib = ffi.open("no-such-library")
```

This works:

```flywheel
import ffi
var libm = ffi.open("m")
print ffi.symbol(libm, "cos") != 0
```

## Messages explained here

- `symbol '…' not found in the library`
