<!-- errors
compression level must be in 0..9
compress.zip expects *
-->
# Arguments of compress

```text
compression level must be in 0..9
```

The level goes from 0 (no compression) to 9 (smallest, slowest). `compress.zip` takes a map from file names to contents.

This causes it:

```flywheel
import compress
print compress.gzip("hello", 12).length
```

This works:

```flywheel
import compress
print compress.gunzip(compress.gzip("hello", 9))
```

## Messages explained here

- `compress.zip expects …`
