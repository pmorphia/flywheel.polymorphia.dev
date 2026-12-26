<!-- errors
web.wait cannot be called from an HTTP handler
web.workers must be called before serving starts
web.workers expects 0..1024 threads
the page is already being served
-->
# Calls that come too late

```text
web.wait cannot be called from an HTTP handler
```

`web.workers` belongs before the routes are served, and `web.wait` at the end of the main program, never in a handler.

This causes it:

```flywheel
import web
web.workers(5000)
```

This works:

```flywheel norun
import web
web.workers(4)
web.serve("/", function() => "hi", 8000)
web.wait()
```

## Messages explained here

- `web.workers must be called before serving starts`
- `web.workers expects 0..1024 threads`
- `the page is already being served`
