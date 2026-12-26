<!-- errors
argument * of * cannot take an array of *
argument * of * needs an array of structs or an int handle
argument * of * points to other values than the array's
this parameter points to *
the address of *
a computed address
the runtime function *
the instruction *
an unexpected constant
-->
# Arrays for native functions

```text
argument … of … cannot take an array of …
```

The C function reads the array's memory directly, so the item type has to match exactly: `float[]` for `float *`, `i32[]` for `int *`, `double[]` for `double *`.

For example:

```flywheel norun
import c audio
float[] samples = [0.0, 0.5, 1.0]
audio.play(samples, samples.length)
```

## Messages explained here

- `argument … of … needs an array of structs or an int handle`
- `argument … of … points to other values than the array's`
- `this parameter points to …`
- `the address of …`
- `a computed address`
- `the runtime function …`
- `the instruction …`
- `an unexpected constant`
