<!-- errors
missing required component attribute '*'
missing component attribute '*'
component <*> needs attribute '*'
inconsistent component attribute type for '*'
-->
# A component needs this attribute

```text
missing required component attribute '…'
```

Each `attr name` that a component's template reads has to be given where it is used, always with the same type.

This causes it:

```flywheel
import html.*
component Card = <p>{attr title}</p>
print <Card />
```

This works:

```flywheel
import html.*
component Card = <p>{attr title}</p>
print <Card title="Hello" />
```

## Messages explained here

- `missing component attribute '…'`
- `component <…> needs attribute '…'`
- `inconsistent component attribute type for '…'`
