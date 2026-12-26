<!-- errors
cannot write to file '*'
cannot append to file '*'
cannot write '*'
cannot write '*': *
cannot write *
cannot write the return value to *
cannot open log file '*'
cannot open log file '*': *
write failed
cannot write
-->
# The file cannot be written

```text
cannot write to file '…'
```

The folder does not exist, you may not write there, or the disk is full. Writing a file does not create missing folders.

This causes it:

```flywheel
import fs
fs.write("no/such/folder/out.txt", "hi")
```

This works:

```flywheel
import fs
var folder = fs.join(fs.temp_dir(), "fw-docs-example")
fs.mkdir(folder)
fs.write(fs.join(folder, "out.txt"), "hi")
print fs.read(fs.join(folder, "out.txt"))
```

## Messages explained here

- `cannot append to file '…'`
- `cannot write '…'`
- `cannot write …`
- `cannot write the return value to …`
- `cannot open log file '…'`
- `write failed`
