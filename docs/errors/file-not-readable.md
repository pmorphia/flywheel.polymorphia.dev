<!-- errors
cannot open file '*'
cannot read '*'
cannot read '*': *
cannot read *
cannot open *
cannot read size of '*': *
read failed
cannot stat*
file operation failed: *
* '*': *
cannot open
cannot read
-->
# The file cannot be opened or read

```text
cannot open file '…'
```

The file does not exist at this path, is a folder, or may not be read. A relative path starts at the folder where the program was started, not where the source file is.

This causes it:

```flywheel
import fs
print fs.read("no-such-file.txt")
```

This works:

```flywheel
import fs
var path = fs.join(__dir__, "no-such-file.txt")
if fs.exists(path) do
    print fs.read(path)
else
    print "no file yet"
end
```

`__dir__` is the folder of the source file. `fs.try_read(path)` gives a `Result` in place of an error.

## Messages explained here

- `cannot read '…'`
- `cannot read …`
- `cannot open …`
- `cannot read size of '…': …`
- `read failed`
- `cannot stat`
- `file operation failed: …`
