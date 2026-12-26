<!-- errors
a command needs a *
command arguments *
process arguments *
each process needs a nonempty command
os.command requires a nonempty *
os.process requires a nonempty command array
os.process expects a string[]
os.start needs a nonempty *
os.start expects a *
os.pipeline expects *
os.pipeline requires at least one command
os.command expects an array of strings
shell commands cannot contain NUL characters
invalid environment variable name '*'
-->
# An empty or invalid command

```text
a command needs a …
```

A command is a list of strings: the program first, then its arguments, without `\0` characters. A pipeline is a list of such lists.

This causes it:

```flywheel
import os
string[] command = []
os.run(command)
```

This works:

```flywheel
import os
print os.run(["echo", "hi"]).stdout.trim()
```

## Messages explained here

- `command arguments …`
- `process arguments …`
- `each process needs a nonempty command`
- `os.command requires a nonempty …`
- `os.process requires a nonempty command array`
- `os.process expects a string[]`
- `os.start needs a nonempty …`
- `os.start expects a …`
- `os.pipeline expects …`
- `os.pipeline requires at least one command`
- `os.command expects an array of strings`
- `shell commands cannot contain NUL characters`
- `invalid environment variable name '…'`
