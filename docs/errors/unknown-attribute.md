<!-- errors
unknown attribute '*' on <*>
expected attribute name
expected a tag or attribute name
expected a tag or attribute name*
-->
# Unknown attribute

```text
unknown attribute '…' on <…>
```

The element has no attribute with this name, which is usually a spelling mistake. Data of your own goes into `data-...` attributes, which every element accepts.

This causes it:

```flywheel
import html.*
print <a hreff="/">Home</a>
```

This works:

```flywheel
import html.*
print <a href="/" data-kind="nav">Home</a>
```

## Messages explained here

- `expected attribute name`
- `expected a tag or attribute name`
