<!-- errors
expected markup node
invalid markup child
append requires markup or text
render expects element or fragment
remove_child requires an element or fragment reference
* requires an element or fragment tree
* requires a tree as its first argument
* expects * argument(s) after its tree
html.parse expects *
* expects an element
cannot cast null to element
-->
# An element or fragment is needed

```text
expected markup node
```

The operation works on markup, such as `<p>text</p>`, and got something else. Put the value inside an element.

This causes it:

```flywheel
import html
print html.render(5)
```

This works:

```flywheel
import html
print html.render(<html.p>{5}</html.p>)
```

## Messages explained here

- `invalid markup child`
- `append requires markup or text`
- `render expects element or fragment`
- `remove_child requires an element or fragment reference`
- `… requires an element or fragment tree`
- `… requires a tree as its first argument`
- `… expects … argument(s) after its tree`
- `html.parse expects …`
- `… expects an element`
- `cannot cast null to element`
