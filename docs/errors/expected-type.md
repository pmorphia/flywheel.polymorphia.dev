<!-- errors
expected type
expected type*
expected a type
unterminated type parameters
-->
# Expected a type

```text
expected type
```

A type was needed: after `returns`, before a parameter's or a field's name, or inside `<...>`.

This causes it:

```flywheel
function f() returns 5
    return 5
end
```

This works:

```flywheel
function f() returns int
    return 5
end
print f()
```

## Messages explained here

- `expected a type`
- `unterminated type parameters`
