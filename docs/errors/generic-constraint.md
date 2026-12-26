<!-- errors
type argument * for * of * does not satisfy '*'
constraint * on * must be a class, an interface, numeric, comparable, or hashable
-->
# The type does not satisfy the constraint

```text
type argument … for … of … does not satisfy '…'
```

The declaration restricts its type parameter, such as `T is comparable`, and this type cannot do what is asked. Use another type, or give your class what is missing: `operator <` for comparable, `hash` and `equals` for hashable.

This causes it:

```flywheel
function largest<T is comparable>(T a, T b) returns T
    return a if a > b else b
end
print largest([1], [2])
```

This works:

```flywheel
function largest<T is comparable>(T a, T b) returns T
    return a if a > b else b
end
print largest(1, 2), largest("a", "b")
```

## Messages explained here

- `constraint … on … must be a class, an interface, numeric, comparable, or hashable`
