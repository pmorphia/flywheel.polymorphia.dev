<!-- errors
unit '*' is ambiguous: * and * both have it; write *.*
unit '*' is ambiguous: * and * both have it
unit namespace '*' is ambiguous: modules * both declare it; *
unit namespace '*' is ambiguous: modules * and * both declare it; *
-->
# More than one unit has this name

```text
unit '…' is ambiguous: … and … both have it; write …. …
```

Two namespaces declare the name. Write the one that is meant in front of it: `5time.min`.

This causes it:

```flywheel
unitns time
unit time.m = 60
unitns length
unit length.m = 1
var x = 5m
```

This works:

```flywheel
unitns time
unit time.m = 60
unitns length
unit length.m = 1
var x = 5length.m
print x
```

## Messages explained here

- `unit namespace '…' is ambiguous: modules … both declare it …`
- `unit namespace '…' is ambiguous: modules … and … both declare it …`
