<!-- errors
cannot convert * to *: they are in different unit namespaces
cannot use * on *: they are in different unit namespaces
cannot use * on * and *: they are in different unit namespaces
cannot convert * to *: * is a unit of *
* needs quantities of one namespace, not * and *
-->
# Quantities of different kinds

```text
cannot convert … to …: they are in different unit namespaces
```

Metres and seconds cannot be added, compared, or converted into each other. Often a division or multiplication is missing, such as distance / time for a speed.

This causes it:

```flywheel
import metric
import time
print 5m + 3s
```

This works:

```flywheel
import metric
import time
print 5m + 30cm, 10m / 2s
```

## Messages explained here

- `cannot use … on …: they are in different unit namespaces`
- `cannot use … on … and …: they are in different unit namespaces`
- `cannot convert … to …: … is a unit of …`
- `… needs quantities of one namespace, not … and …`
