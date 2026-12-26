<!-- errors
argument '*' is given twice
-->
# An argument is given twice

```text
argument '…' is given twice
```

A parameter got a value by position and again by name, or its name appears twice in the call.

This causes it:

```flywheel
function greet(string name)
    print name
end
greet("Ann", name="Bo")
```

This works:

```flywheel
function greet(string name)
    print name
end
greet(name="Bo")
```
