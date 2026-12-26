<!-- errors
this argument has no value
them in a module that declares one of them
print expects at least one value
declaration needs a concrete non-void type
this conversion needs a value
match requires a value
-->
# This argument has no value

```text
this argument has no value
```

The expression is a call of a function that returns nothing, so there is no value to print, store, or pass on. Call it on its own line, or make the function return something.

This causes it:

```flywheel
function hello()
    print "hi"
end
var x = hello()
```

This works:

```flywheel
function hello() returns string
    return "hi"
end
var x = hello()
print x
```

## Messages explained here

- `them in a module that declares one of them`
- `print expects at least one value`
- `declaration needs a concrete non-void type`
- `this conversion needs a value`
- `match requires a value`
