<!-- errors
URLs are not available in flywheel.js: '*'
files are not available in the browser (flywheel.js): '*'
network requests are not available in flywheel.js
web.static is not available in flywheel.js
native imports (import *) are not available in flywheel.js; *
flywheel.desktop is not available in flywheel.js; *
flywheel.serve is not available in flywheel.js; *
importing URLs ('*') is not available in flywheel.js; *
importing files ('*') needs files: *
module '*' is not available in flywheel.js; install Flywheel to use it
module '*' not found (searched *flywheel.js cannot load installed packages*
module * has no member '*' in flywheel.js
-->
# Not available in flywheel js

```text
URLs are not available in flywheel.js: '…'
```

flywheel js runs programs inside a web page or Node, where files, sockets, processes, and native code are out of reach. Everything about the language itself works.

In flywheel js, this causes it:

```flywheel
import sqlite
```

This works:

```flywheel
var where = "flywheel js" if __impl__ == "js" else "Flywheel"
print "running in {where}"
```

What to do:

- Install [Flywheel](../../README.md) or Flywheel Lite to run the same program with everything available.

## Messages explained here

- `files are not available in the browser (flywheel.js): '…'`
- `network requests are not available in flywheel.js`
- `web.static is not available in flywheel.js`
- `native imports (import …) are not available in flywheel.js …`
- `flywheel.desktop is not available in flywheel.js …`
- `flywheel.serve is not available in flywheel.js …`
- `importing URLs ('…') is not available in flywheel.js …`
- `importing files ('…') needs files: …`
- `module '…' is not available in flywheel.js; install Flywheel to use it`
- `module '…' not found (searched …flywheel.js cannot load installed packages`
- `module … has no member '…' in flywheel.js`
