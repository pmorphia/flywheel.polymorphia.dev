<!-- errors
unknown base class '*'
'*' is not a class; use implements for interfaces
* can only extend a class
duplicate base class '*'
inheritance cycle through '*'
class * has an inconsistent base class order (no linearization)
-->
# What a class can extend

```text
unknown base class '…'
```

A class extends other classes, each listed once, and never itself through a detour. Interfaces come after `implements`. When one base extends another, list the more specific one first.

This causes it:

```flywheel
interface Shape
    function area() returns double
end
class Square extends Shape
    double side = 1.0
end
```

This works:

```flywheel
interface Shape
    function area() returns double
end
class Square implements Shape
    double side = 1.0
    function area() returns double
        return this.side * this.side
    end
end
print Square().area()
```

## Messages explained here

- `'…' is not a class; use implements for interfaces`
- `… can only extend a class`
- `duplicate base class '…'`
- `inheritance cycle through '…'`
- `class … has an inconsistent base class order (no linearization)`
