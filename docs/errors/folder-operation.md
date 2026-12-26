<!-- errors
cannot create directory '*': *
cannot list directory '*': *
cannot remove '*': *
cannot copy '*': *
cannot move '*': *
cannot make absolute '*': *
cannot determine directory: *
cannot change directory to*
cannot create directory
cannot list
cannot remove
cannot copy
cannot move
cannot list '*'*
-->
# Folder, copy, or move failed

```text
cannot create directory '…': …
```

The system's reason is at the end of the message. Usually the path does not exist, may not be changed, or is a folder that still has files in it.

This causes it:

```flywheel
import fs
print fs.list("no-such-folder")
```

This works:

```flywheel
import fs
if fs.is_dir("no-such-folder") do
    print fs.list("no-such-folder")
else
    print "nothing there"
end
```

`fs.remove` deletes only empty folders. `fs.remove_all` deletes a folder with everything in it.

## Messages explained here

- `cannot list directory '…': …`
- `cannot remove '…': …`
- `cannot copy '…': …`
- `cannot move '…': …`
- `cannot make absolute '…': …`
- `cannot determine directory: …`
- `cannot change directory to`
- `cannot list '…'…`
