<!-- errors
methods cannot be used as function values yet; wrap the call in a lambda
methods of struct * cannot be used as function values; wrap the call in a lambda
method requires a receiver
module namespace requires a member name
-->
# A method used as a value

```text
methods cannot be used as function values yet; wrap the call in a lambda
```

A struct is copied wherever it goes, so its method cannot be kept as a function on its own. Wrap the call in a lambda, which keeps the struct with it.

This causes it:

```flywheel
struct Point
    int x
    function moved(int n) returns int
        return this.x + n
    end
end
var p = Point(1)
var f = p.moved
```

This works:

```flywheel
struct Point
    int x
    function moved(int n) returns int
        return this.x + n
    end
end
var p = Point(1)
var f = function(int n) => p.moved(n)
print f(2)
```

## Messages explained here

- `methods of struct … cannot be used as function values; wrap the call in a lambda`
- `method requires a receiver`
- `module namespace requires a member name`
