<!-- errors
paths cannot contain NUL bytes
-->
# A path with a NUL character

```text
paths cannot contain NUL bytes
```

Paths cannot contain the character `\0`. It usually comes from binary data that was read as text. Remove it with `text.replace("\0", "")`, or check where the path comes from.

This causes it:

```flywheel norun
import fs
print fs.read("a\u{0}b")
```

This works:

```flywheel
import fs
print fs.exists("a\u{0}b".replace("\u{0}", ""))
```
