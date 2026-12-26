<!-- errors
invalid selector*
empty selector
empty selector group
selector cannot be empty
invalid attribute selector in '*'
expected closing ]
expected tag, class, ID, or attribute selector
unclosed attribute string
unfinished escape
unsupported attribute operator
selectors are strings
expected a name
expected ')'
expected '(' after :*
invalid attribute selector
-->
# Invalid selector

```text
empty selector
```

A selector is a tag (`p`), a class (`.card`), an id (`#main`), or an attribute (`[type="text"]`), combined with spaces, `>`, `+`, `~`, and commas. This one has a typing mistake at the position shown.

This causes it:

```flywheel
import html.*
var page = <div><p class="card">a</p></div>
print page.query("p..card")
```

This works:

```flywheel
import html.*
var page = <div><p class="card">a</p></div>
print page.query("p.card")
```

## Messages explained here

- `selector cannot be empty`
- `invalid attribute selector in '…'`
- `expected closing ]`
- `expected tag, class, ID, or attribute selector`
- `unclosed attribute string`
- `unfinished escape`
- `unsupported attribute operator`
- `selectors are strings`
- `expected a name`
- `expected '(' after :…`
