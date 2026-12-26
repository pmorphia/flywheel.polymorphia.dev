<!-- errors
class * must implement *.*
'*' is not an interface
unknown interface '*'
* can only implement interfaces
-->
# The class does not implement its interface

```text
class … must implement …. …
```

A class that `implements` an interface has to declare every method of it, with the same parameters and result.

This causes it:

```flywheel
interface Shape
    function area() returns double
end
class Square implements Shape
    double side = 2.0
end
```

This works:

```flywheel
interface Shape
    function area() returns double
end
class Square implements Shape
    double side = 2.0
    function area() returns double
        return this.side * this.side
    end
end
print Square().area()
```

## Messages explained here

- `'…' is not an interface`
- `unknown interface '…'`
- `… can only implement interfaces`
