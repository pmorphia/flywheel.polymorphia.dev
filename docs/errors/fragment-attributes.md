<!-- errors
fragments do not have attributes
fragments have no attributes
fragments have no attributes (*)
-->
# A fragment has no attributes

```text
fragments do not have attributes
```

`<>...</>` groups children without an element around them, so there is nothing to put an attribute or a class on. Use an element, such as `div`.

This causes it:

```flywheel
import html.*
var parts = <><p>a</p></>
parts.add_class("wide")
```

This works:

```flywheel
import html.*
var parts = <div><p>a</p></div>
parts.add_class("wide")
print parts
```

## Messages explained here

- `fragments have no attributes`
