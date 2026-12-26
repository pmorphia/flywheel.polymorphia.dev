<!-- errors
cannot convert * to *; give the number a unit, such as *
cannot use * on *; give the number a unit, such as *
cannot use * on * and *; give the number a unit
cannot use * as *; give the number a unit, such as *
cannot convert * to *; use .value for the number, or `in` to change its unit
* cannot mix * and *; give every value a unit
*(x) needs a quantity such as 15s, got *
`in` converts a quantity to a unit
-->
# A quantity and a plain number

```text
cannot convert … to …; give the number a unit, such as …
```

`5s + 1` could mean a second or an hour, so the number needs a unit too. To leave units behind, take the number with `.value`.

This causes it:

```flywheel
import time
print 5s + 1
```

This works:

```flywheel
import time
print 5s + 1s, (5s).value + 1
```

## Messages explained here

- `cannot use … on …; give the number a unit, such as …`
- `cannot use … on … and …; give the number a unit`
- `cannot use … as …; give the number a unit, such as …`
- `cannot convert … to …; use .value for the number, or 'in' to change its unit`
- `… cannot mix … and …; give every value a unit`
- `…(x) needs a quantity such as 15s, got …`
- `'in' converts a quantity to a unit`
