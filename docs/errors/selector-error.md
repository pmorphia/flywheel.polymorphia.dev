<!-- errors
type:SelectorError
-->
# SelectorError

A selector for `query`, `query_all`, or `matches` could not be read. The [supported selectors](../html-dom.md#supported-selectors) are listed in the HTML tools.

For example:

```flywheel
import html.*
print <p class="a">x</p>.matches(".a")
```
