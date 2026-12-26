<!-- errors
HTTP handler must take no arguments or one web.request and return *
HTTP handler returned null
HTTP handler returned an unsupported value
HTTP status * is outside 100..599
invalid HTTP response header '*'
* expects a body and an optional status
* headers must be map<string, string>
-->
# What a web handler returns

```text
HTTP handler must take no arguments or one web.request and return …
```

A handler takes nothing or one `web.request`, and returns an element, a string, or a `web.response` with a status from 100 to 599.

This causes it:

```flywheel
import web
web.serve("/", function() => 5, 0)
```

This works:

```flywheel norun
import web
web.serve("/", function(web.request req) => web.text("you asked for {req.path}"), 8000)
```

## Messages explained here

- `HTTP handler returned null`
- `HTTP handler returned an unsupported value`
- `HTTP status … is outside 100..599`
- `invalid HTTP response header '…'`
- `… expects a body and an optional status`
- `… headers must be map<string, string>`
