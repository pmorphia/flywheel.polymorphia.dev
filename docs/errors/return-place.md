<!-- errors
return is only valid inside a function or at the top level of the main file
return null requires an explicit nullable return type
-->
# return outside a function

```text
return is only valid inside a function or at the top level of the main file
```

Only functions and the main file can return. An imported module runs its top level once and has nobody to return to: use `if` around the code that should be skipped. A function that may return `null` has to say so: `returns int?`.

This causes it:

```flywheel
function find(int n)
    return null
end
print find(1)
```

This works:

```flywheel
function find(int n) returns int?
    if n > 0 do
        return n
    end
    return null
end
print find(1)
```

## Messages explained here

- `return null requires an explicit nullable return type`
