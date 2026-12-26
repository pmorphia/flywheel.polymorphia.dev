<!-- errors
--* expects a number, got '*'
--* expects a whole number, got '*'
* expects a number, got '*'
* expects a whole number, got '*'
-->
# An option has the wrong value

```text
--… expects a number, got '…'
```

Someone gave this program an option whose value is not a number, such as `--port eighty`. Catch the error to answer with a clear message.

For example:

```flywheel
import cli
var app = cli.app("serve", "Serves files.")
app.option("port", "p", "the port", "8000")
var args = app.parse(["--port", "80"])
print args.integer("port")
```

## Messages explained here

- `--… expects a whole number, got '…'`
- `… expects a number, got '…'`
- `… expects a whole number, got '…'`
