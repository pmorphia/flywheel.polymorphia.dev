<!-- errors
markup '&' must begin an entity (use &amp;)
markup '&' must begin an entity (use &amp;)*
unknown markup entity '&*;'
invalid numeric entity
invalid numeric entity*
-->
# & in markup

```text
markup '&' must begin an entity (use &amp;)
```

In markup, `&` starts an entity. For the character itself, write `&amp;`. Known names are `amp`, `lt`, `gt`, `quot`, and `apos`. For others, use the character itself or its number.

This causes it:

```flywheel
import html.*
print <p>Fish & chips</p>
```

This works:

```flywheel
import html.*
print <p>Fish &amp; chips, &#169; 2026</p>
```

## Messages explained here

- `unknown markup entity '&…;'`
- `invalid numeric entity`
