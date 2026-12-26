<!-- errors
catch expects a plain error name such as "ValueError"
catch expects a plain error name such as "ValueError"*
a catch name must be a plain string
expected a plain string
-->
# catch takes a plain error name

```text
catch expects a plain error name such as "ValueError"
```

`catch "Name"` compares against a fixed name, so the string cannot contain an interpolation. To decide by a computed name, catch every error and compare `e.name`.

This causes it:

```flywheel
var kind = "Value"
try
    throw "ValueX" with "no"
catch "{kind}X" e
    print e.message
end
```

This works:

```flywheel
var kind = "Value"
try
    throw "ValueX" with "no"
catch e
    if e.name == kind + "X" run print e.message
end
```

## Messages explained here

- `a catch name must be a plain string`
- `expected a plain string`
