<!-- errors
cannot assign to a field of a temporary *; store the struct in a variable, change it, and put it back
a field of a temporary struct cannot be assigned
cannot assign a field of a temporary or constant *
-->
# Changing a field of a temporary

```text
cannot assign to a field of a temporary …; store the struct in a variable, change it, and put it back
```

The struct comes straight from a call, so the change would be lost with it. Store it in a variable first.

This causes it:

```flywheel
struct Point
    int x
end
function origin() returns Point
    return Point(0)
end
origin().x = 5
```

This works:

```flywheel
struct Point
    int x
end
function origin() returns Point
    return Point(0)
end
var p = origin()
p.x = 5
print p.x
```

## Messages explained here

- `a field of a temporary struct cannot be assigned`
- `cannot assign a field of a temporary or constant …`
