<!-- errors
window event loop is already running
a desktop event loop is already running
desktop.quit requires a running window
-->
# The window loop

```text
window event loop is already running
```

One loop shows all windows, and `run` returns when they are closed. To show several at once, use `desktop.run([a, b])`. `desktop.quit()` works only while windows are shown.

This causes it:

```flywheel
import desktop
desktop.quit()
```

This works:

```flywheel norun
import desktop
var a = desktop.window("One")
var b = desktop.window("Two")
desktop.run([a, b])
```

## Messages explained here

- `a desktop event loop is already running`
- `desktop.quit requires a running window`
