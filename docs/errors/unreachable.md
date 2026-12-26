<!-- errors
unreachable statement
-->
# Code that can never run

```text
unreachable statement
```

A `return`, `throw`, `break`, or `continue` comes right before this statement in the same block, so it can never run. Remove it, or move it before the exit.

This causes it:

```flywheel
function f() returns int
    return 1
    print "done"
end
```

This works:

```flywheel
function f() returns int
    print "done"
    return 1
end
print f()
```
