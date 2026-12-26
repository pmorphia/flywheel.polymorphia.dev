<!-- errors
interface * cannot be constructed
-->
# An interface cannot be constructed

```text
interface … cannot be constructed
```

An interface has no code to run. Construct a class that implements it, and store that in a variable of the interface's type.

This causes it:

```flywheel
interface Shape
    function area() returns double
end
var s = Shape()
```

This works:

```flywheel
interface Shape
    function area() returns double
end
class Unit implements Shape
    function area() returns double
        return 1.0
    end
end
Shape s = Unit()
print s.area()
```
