<!-- errors
missing argument '*'
missing argument '*' to *
* is missing argument '*'
*.* needs '*'
-->
# A required argument is missing

```text
missing argument '…'
```

The named parameter has no default, so every call has to give it a value. Add it to the call, or give the parameter a default in the declaration.

This causes it:

```flywheel
function greet(string name, string mark)
    print name + mark
end
greet("Ann")
```

This works:

```flywheel
function greet(string name, string mark = "!")
    print name + mark
end
greet("Ann")
greet("Ann", "?")
```

## Messages explained here

- `… is missing argument '…'`
