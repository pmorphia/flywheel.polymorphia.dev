<!-- errors
'attr' is only valid in component templates
'attr' is valid only in a component template
'attr' used outside a component
'inner' is reserved for component child content
-->
# attr outside a component

```text
'attr' is only valid in component templates
```

`attr name` reads an attribute given to a component, so it only works in the template of one. A function uses its parameters.

This causes it:

```flywheel
import html.*
print <p>{attr title}</p>
```

This works:

```flywheel
import html.*
function card(string title) returns element
    return <p>{title}</p>
end
print card("Hello")
```

## Messages explained here

- `'attr' is valid only in a component template`
- `'attr' used outside a component`
- `'inner' is reserved for component child content`
