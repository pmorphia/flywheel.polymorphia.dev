<!-- errors
stack overflow
stack overflow (recursion too deep or unbounded)
-->
# Stack overflow

```text
stack overflow
```

A function calls itself, directly or through others, without ever stopping, or far too many times. A recursive function needs a case that returns without another call. This error ends the program and cannot be caught.

This causes it:

```flywheel
function count(int n) returns int
    return 1 + count(n + 1)
end
print count(0)
```

This works:

```flywheel
function count(int n) returns int
    if n >= 100 do
        return 0
    end
    return 1 + count(n + 1)
end
print count(0)
```

For very long chains, use a loop with an array that holds the work still to do.
