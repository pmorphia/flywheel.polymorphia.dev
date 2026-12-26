<!-- errors
unknown tag '*'
unknown tag '*'; *
unknown tag <*>; *
unknown component <*>
-->
# Unknown tag

```text
unknown tag '…'
```

A tag is an HTML element, which needs `import html.*`, or a component of your own. Component names are case-sensitive.

This causes it:

```flywheel
print <h1>Hello</h1>
```

This works:

```flywheel
import html.*
component Title = <h1>{attr text}</h1>
print <Title text="Hello" />
```

## Messages explained here

- `unknown tag <…> …`
- `unknown component <…>`
