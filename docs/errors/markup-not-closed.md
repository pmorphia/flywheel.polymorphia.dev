<!-- errors
unterminated markup literal
unterminated markup literal*
unterminated markup literal: <*> is never closed; close it with </*>, or write <* /> *
missing closing tag
missing closing tag for <*>
missing </>
unterminated <*>
<*> needs a closing tag </*>; only void tags and components without `attr inner` may leave it out
missing </*>
-->
# Markup that is not closed

```text
unterminated markup literal
```

Every element needs its closing tag, or `/>` when it is empty. Only elements such as `br` and `img` do without.

This causes it:

```flywheel
import html.*
print <div><p>Hello</div>
```

This works:

```flywheel
import html.*
print <div><p>Hello</p><br></div>
```

## Messages explained here

- `missing closing tag`
- `unterminated <…>`
- `<…> needs a closing tag </…>; only void tags and components without 'attr inner' may leave it out`
