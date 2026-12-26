<!-- errors
non-void function '*' must return on all paths
non-void lambda must return on all paths
inferred non-void function must return on all paths
non-void function must return a value
cannot mix value and bare returns
inconsistent inferred return types
-->
# Not every path returns a value

```text
non-void function '…' must return on all paths
```

A function with a result must return one however it ends. Usually an `if` returns and the code after it does not. All its `return`s must also give the same type.

This causes it:

```flywheel
function sign(int n) returns string
    if n < 0 do
        return "negative"
    end
end
```

This works:

```flywheel
function sign(int n) returns string
    if n < 0 do
        return "negative"
    end
    return "zero or more"
end
print sign(-1)
```

## Messages explained here

- `non-void lambda must return on all paths`
- `inferred non-void function must return on all paths`
- `non-void function must return a value`
- `cannot mix value and bare returns`
- `inconsistent inferred return types`
