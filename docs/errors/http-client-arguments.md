<!-- errors
* expects url *
* expects url, body, *
* expects method, url, *
flywheel.serve expects an int port
-->
# Arguments of a request

```text
… expects url …
```

Requests take the URL first, then the body where there is one, then headers as a `map<string, string>`.

This causes it:

```flywheel
import web
web.post("https://example.com/")
```

This works:

```flywheel norun
import web
web.post("https://example.com/items", "name=x", {"Content-Type": "application/x-www-form-urlencoded"})
```

## Messages explained here

- `… expects url, body …`
- `… expects method, url …`
- `flywheel.serve expects an int port`
