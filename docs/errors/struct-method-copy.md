<!-- errors
a method of struct * works on a copy, so it cannot change '*'; return a new * instead
struct methods work on a copy of *; return a new value instead of assigning this.*
-->
# A struct's method works on a copy

```text
a method of struct … works on a copy, so it cannot change '…'; return a new … instead
```

Changing a field of `this` in a struct would change only the copy that the method got. Return a new value, and store it with `.=`.

This causes it:

```flywheel
struct Point
    int x
    function move(int n)
        this.x += n
    end
end
```

This works:

```flywheel
struct Point
    int x
    function moved(int n) returns Point
        return Point(this.x + n)
    end
end
var p = Point(1)
p .= moved(4)
print p.x
```

## Messages explained here

- `struct methods work on a copy of …; return a new value instead of assigning this. …`
