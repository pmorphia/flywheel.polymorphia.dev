<!-- errors
file mode must be "r", "w", "a", or "r+"
invalid file mode "*"
-->
# Unknown file mode

```text
file mode must be "r", "w", "a", or "r+"
```

`io.open` takes `"r"` to read, `"w"` to replace the file, `"a"` to add at its end, and `"r+"` to read and write. There is no `b`: files are always read and written as they are.

This causes it:

```flywheel
import io
var f = io.open("data.bin", "rb")
```

This works:

```flywheel
import fs
import io
var f = io.open(fs.join(fs.temp_dir(), "fw-docs-data.bin"), "w")
f.close()
```

## Messages explained here

- `invalid file mode "…"`
