<!-- errors
cannot listen on *:*: *
cannot listen on HTTP socket
cannot bind HTTP port * on *
HTTP port * is already bound to *
HTTP listener wait failed
cannot create HTTP socket
cannot determine HTTP address
-->
# The port cannot be opened

```text
cannot listen on HTTP socket
```

Another program, often an earlier run of this one, already listens on this port. Ports below 1024 need special rights on most systems.

What to do:

- Stop the other program: `lsof -i :8000` shows it on Linux and macOS.
- Or choose another port. With port `0`, the system picks a free one, and the URL that `web.serve` returns tells which.

## Messages explained here

- `cannot bind HTTP port … on …`
- `HTTP port … is already bound to …`
- `HTTP listener wait failed`
- `cannot create HTTP socket`
- `cannot determine HTTP address`
