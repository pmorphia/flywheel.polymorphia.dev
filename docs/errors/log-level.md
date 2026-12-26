<!-- errors
unknown log level '*'
unknown color '*'
-->
# Unknown log level or color

```text
unknown log level '…'
```

Only the listed names are known. Log levels are `debug`, `info`, `warn`, and `error`, and colors are plain names such as `red` and `cyan`.

This causes it:

```flywheel
import ansi
print ansi.color("hi", "reddish")
```

This works:

```flywheel
import ansi
print ansi.color("hi", "red").length > 2
```

## Messages explained here

- `unknown color '…'`
