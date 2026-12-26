<!-- errors
HTTP route must start with '/'
'*' is only allowed as the last HTTP route segment
duplicate HTTP route * *
invalid HTTP method '*'
static directory '*' does not exist
web.static expects route, directory, port, and an optional host
-->
# A route is not valid

```text
HTTP route must start with '/'
```

A route starts with `/`, takes `*` only at its end, and is registered once per method and port. A part such as `:id` matches anything and is read from `req.params`.

This causes it:

```flywheel
import web
web.serve("home", function() => "hi", 0)
```

This works:

```flywheel norun
import web
web.serve("/home", function() => "hi", 8000)
```

## Messages explained here

- `'…' is only allowed as the last HTTP route segment`
- `duplicate HTTP route … …`
- `invalid HTTP method '…'`
- `static directory '…' does not exist`
- `web.static expects route, directory, port, and an optional host`
