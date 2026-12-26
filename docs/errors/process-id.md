<!-- errors
process * is not a child of this program
process * was not started by os.start
os.kill needs a process ID above 0
-->
# Not a process of this program

```text
process … is not a child of this program
```

`os.wait` and `os.alive` work with the numbers that `os.start` returned in this same program. `os.kill` needs a real process ID, so check that the program was started.

This causes it:

```flywheel
import os
print os.wait(1)
```

This works:

```flywheel norun
import os
var server = os.start(["python3", "-m", "http.server"], "server.log")
print os.alive(server)
os.kill(server)
print os.wait(server)
```

## Messages explained here

- `process … was not started by os.start`
- `os.kill needs a process ID above 0`
