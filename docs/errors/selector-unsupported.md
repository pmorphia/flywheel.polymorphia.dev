<!-- errors
unsupported pseudo-class ':*'
unsupported selector syntax
expected an+b expression
invalid an+b expression
invalid selector*unsupported pseudo-class ':*'
invalid selector*unsupported selector syntax
invalid selector*an+b expression
invalid selector*pseudo-elements are not supported
pseudo-elements are not supported
-->
# Selector that is not supported

```text
unsupported pseudo-class ':…'
```

Queries know `:first-child`, `:last-child`, `:nth-child(2n+1)`, `:not(...)`, `:empty`, `:checked`, and [some others](../html-dom.md#supported-selectors). States that exist only in a browser, such as `:hover`, are not among them.

This causes it:

```flywheel
import html.*
var page = <div><p>a</p></div>
print page.query("p:hover")
```

This works:

```flywheel
import html.*
var page = <div><p>a</p></div>
print page.query("p:first-child")
```

## Messages explained here

- `unsupported selector syntax`
- `expected an+b expression`
- `invalid an+b expression`
- `pseudo-elements are not supported`
