<!-- errors
ffi signature*
unknown * type *in ffi signature '*'
ffi.call expects *
ffi.call needs *
ffi.call takes at most 12 arguments
ffi.call argument * must be *
ffi.call passes int, double, bool, and string arguments*
ffi calls take at most *
ffi.* expects * argument(s)
ffi.* expects * to  argument(s)
ffi.symbol needs a library from ffi.open
ffi.symbol expects a symbol name
ffi.open expects a library name
-->
# The signature of an ffi call

```text
ffi signature
```

The signature is a string literal such as `"double(double, int)"` that must describe the C function exactly, followed by one value per parameter.

This causes it:

```flywheel
import ffi
var libm = ffi.open("m")
print ffi.call(ffi.symbol(libm, "cos"), "double(double)")
```

This works:

```flywheel
import ffi
var libm = ffi.open("m")
print ffi.call(ffi.symbol(libm, "cos"), "double(double)", 0.0)
```

## Messages explained here

- `unknown … type …in ffi signature '…'`
- `ffi.call expects …`
- `ffi.call needs …`
- `ffi.call takes at most 12 arguments`
- `ffi.call argument … must be …`
- `ffi.call passes int, double, bool, and string arguments`
- `ffi calls take at most …`
- `ffi.… expects … argument(s)`
- `ffi.symbol needs a library from ffi.open`
- `ffi.symbol expects a symbol name`
- `ffi.open expects a library name`
