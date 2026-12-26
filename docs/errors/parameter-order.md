<!-- errors
expected a parameter name after the type '*' (parameters are written *type name*)
-->
# A parameter is written type first

```text
expected a parameter name after the type '…' (parameters are written …type name…)
```

Parameters are written with the type before the name: `string name`, not `name` alone or `name: string`.

This causes it:

```flywheel
function greet(name)
    print name
end
```

This works:

```flywheel
function greet(string name)
    print name
end
greet("Ann")
```
