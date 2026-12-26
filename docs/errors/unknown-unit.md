<!-- errors
unknown unit '*' after *
unknown unit '*' after *; *
unknown unit '*' after *, which declares it
*' after *; declare units with unitns and unit*
unit namespace '*' has no unit '*'
-->
# Unknown unit

```text
unknown unit '…' after …
```

A number directly followed by a name is a quantity, and no unit has this name. Import the library that declares it (`time`, `metric`, `imperial`), or declare it.

This causes it:

```flywheel
print 5km
```

This works:

```flywheel
import metric
print 5km in m
```

## Messages explained here

- `…' after …; declare units with unitns and unit`
- `unit namespace '…' has no unit '…'`
