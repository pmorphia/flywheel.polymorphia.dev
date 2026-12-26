<!-- errors
recursive functions require an explicit 'returns T'
-->
# A recursive function needs its return type

```text
recursive functions require an explicit 'returns T'
```

The result type is normally worked out from the body, but this body calls the function itself. Write the type after `returns`.

This causes it:

```flywheel
function fact(int n)
    return 1 if n < 2 else n * fact(n - 1)
end
print fact(5)
```

This works:

```flywheel
function fact(int n) returns int
    return 1 if n < 2 else n * fact(n - 1)
end
print fact(5)
```
