<!-- errors
cannot assign to const '*'
cannot assign to constant '*'
static field '*' of * is constant
'*' declarations cannot be const
-->
# A constant cannot change

```text
cannot assign to const '…'
```

`const` gives a name to a value once. Declare it with `var` or a type if it has to change.

This causes it:

```flywheel
const int limit = 3
limit = 4
```

This works:

```flywheel
int limit = 3
limit = 4
print limit
```

## Messages explained here

- `cannot assign to constant '…'`
- `static field '…' of … is constant`
- `'…' declarations cannot be const`
