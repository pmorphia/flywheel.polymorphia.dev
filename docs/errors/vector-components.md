<!-- errors
<*> takes at most * components
* has the components *, not '*'
<*> component '*' must be a number or {expression}, such as *
<*> is a value and holds no children
<*> is a value and holds no children*
unexpected '*' in <*>
-->
# Components of a vector

```text
<…> takes at most … components
```

A `vector2` has `x` and `y`, a `vector3` also `z`, and a `vector4` also `w`. Each is a number, or an expression in braces.

This causes it:

```flywheel
print <vector2 1 2 3>
```

This works:

```flywheel
int n = 4
print <vector2 1 2>, <vector3 x=1 z={n}>
```

## Messages explained here

- `… has the components …, not '…'`
- `<…> component '…' must be a number or {expression}, such as …`
- `<…> is a value and holds no children`
- `unexpected '…' in <…>`
