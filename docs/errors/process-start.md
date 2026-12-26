<!-- errors
cannot start process*
cannot create process pipe*
cannot run the shell: *
cannot locate Windows command shell
cannot read process exit status
cannot wait for process*
process argument is too long
cannot run *
cannot run *: No such file or directory
-->
# The program cannot be started

```text
cannot start process
```

There is no program with this name on the `PATH`, or it may not be run. Give the name and each argument as items of their own, not as one line of text.

This causes it:

```flywheel
import os
os.run(["git status"])
```

This works:

```flywheel
import os
try
    print os.run(["echo", "hello"]).stdout.trim()
catch ProcessError e
    print "not installed:", e.message
end
```

## Messages explained here

- `cannot create process pipe`
- `cannot run the shell: …`
- `cannot locate Windows command shell`
- `cannot read process exit status`
- `cannot wait for process`
- `process argument is too long`
- `cannot run …: No such file or directory`
