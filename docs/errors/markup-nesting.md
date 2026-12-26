<!-- errors
markup is nested too deeply
markup is nested too deeply*
markup nested too deeply
markup children nested too deeply
DOM child nesting exceeds 256
DOM clone nesting exceeds 256
DOM nesting exceeds 256
DOM text nesting exceeds 256
DOM traversal limit exceeded
cyclic markup tree
markup insertion would create a cycle
cannot insert a node into itself or its descendants
-->
# Markup nested too deeply, or in itself

```text
markup is nested too deeply
```

A tree can be 256 levels deep, and no element can contain itself. Add a copy, made with `.clone()`, when an element should appear inside a similar one.

This causes it:

```flywheel
import html.*
var box = <div></div>
box.append(box)
```

This works:

```flywheel
import html.*
var box = <div></div>
box.append(box.clone())
print box
```

## Messages explained here

- `markup nested too deeply`
- `markup children nested too deeply`
- `DOM child nesting exceeds 256`
- `DOM clone nesting exceeds 256`
- `DOM nesting exceeds 256`
- `DOM text nesting exceeds 256`
- `DOM traversal limit exceeded`
- `cyclic markup tree`
- `markup insertion would create a cycle`
- `cannot insert a node into itself or its descendants`
