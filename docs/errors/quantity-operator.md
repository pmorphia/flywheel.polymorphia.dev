<!-- errors
operator * is not defined for quantities; use *
cannot use * on *
cannot use * on * and *
// divides an int quantity by an int; use / for *
* with int[*] needs floating point
-->
# Not defined for quantities

```text
operator … is not defined for quantities; use …
```

Quantities can be added, subtracted, compared, and divided within one kind, and scaled by a number. Other operators have no meaning for them, and `//` keeps whole numbers only.

This causes it:

```flywheel
import time
print 5s ** 2
```

This works:

```flywheel
import time
print 5s * 2, 90s % 1min, 7s // 2
```

## Messages explained here

- `cannot use … on …`
- `// divides an int quantity by an int; use / for …`
- `… with int[…] needs floating point`
