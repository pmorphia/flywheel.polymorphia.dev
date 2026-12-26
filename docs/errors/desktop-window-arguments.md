<!-- errors
desktop.window expects optional title, width, and height
desktop.window.* expects *
desktop.run expects an array of windows
desktop.run needs at least one window
window dimensions must be positive 32-bit integers
window title cannot contain NUL bytes
window HTML cannot contain NUL bytes
-->
# Arguments of a window

```text
desktop.window expects optional title, width, and height
```

A window takes a title, a width, and a height, and `load` takes one element or fragment.

This causes it:

```flywheel
import desktop
var window = desktop.window("Hello", 0, 0)
```

This works:

```flywheel norun
import desktop
import html.*
var window = desktop.window("Hello", 480, 320)
window.load(<h1>Hello</h1>)
window.run()
```

## Messages explained here

- `desktop.window.… expects …`
- `desktop.run expects an array of windows`
- `desktop.run needs at least one window`
- `window dimensions must be positive 32-bit integers`
- `window title cannot contain NUL bytes`
- `window HTML cannot contain NUL bytes`
