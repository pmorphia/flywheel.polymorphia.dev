<!-- errors
file '*' is closed
file is closed
expected io.file
-->
# The file is closed

```text
file '…' is closed
```

The file was used after `close()`. Close it last: `defer file.close()`, right after opening it in a function, does that for you.

This causes it:

```flywheel
import fs
import io
var path = fs.join(fs.temp_dir(), "fw-docs-log.txt")
var log = io.open(path, "w")
log.close()
log.write("late")
```

This works:

```flywheel
import fs
import io
function save(string text)
    var log = io.open(fs.join(fs.temp_dir(), "fw-docs-log.txt"), "w")
    defer log.close()
    log.write(text)
end
save("in time")
```

## Messages explained here

- `file is closed`
- `expected io.file`
