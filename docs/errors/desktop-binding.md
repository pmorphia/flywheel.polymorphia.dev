<!-- errors
duplicate binding '*'
no binding named *
binding name must be a JavaScript identifier
bindings must be added before the window runs
JavaScript bindings are not available in flywheel.js
-->
# Functions for the page's JavaScript

```text
duplicate binding '…'
```

`window.bind(name, function)` makes a function callable from the page. Bind before `run`, once per name, with a name that is valid in JavaScript.

This causes it:

```flywheel
import desktop
var window = desktop.window("Hello")
window.bind("my name", function(string value) => value)
```

This works:

```flywheel norun
import desktop
var window = desktop.window("Hello")
window.bind("shout", function(string value) => value.upper())
window.run()
```

## Messages explained here

- `no binding named …`
- `binding name must be a JavaScript identifier`
- `bindings must be added before the window runs`
- `JavaScript bindings are not available in flywheel.js`
