<!-- errors
static fields need an initial value, such as static int count = 0
static fields need an initial value, such as static int count = 0*
-->
# A static field needs a value

```text
static fields need an initial value, such as static int count = 0
```

A `static` field belongs to the class, so no constructor sets it. Give it its first value in the declaration.

This causes it:

```flywheel
class Counter
    static int made
end
```

This works:

```flywheel
class Counter
    static int made = 0
end
Counter.made += 1
print Counter.made
```
