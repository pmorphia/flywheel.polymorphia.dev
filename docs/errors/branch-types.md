<!-- errors
the branches of 'x if condition else y' have different types, * and *
'x if condition else y' needs a value of a concrete type
'x if condition else y' needs instances, not class references; call the class to construct one
the cases of a match expression have different types*
a match expression needs a value in every case
a match expression with a null case needs the nullable type*
-->
# The branches have different types

```text
the branches of 'x if condition else y' have different types, … and …
```

An expression has one type, whichever branch is taken. Make both sides the same type, or say which type is wanted by declaring the variable.

This causes it:

```flywheel
bool found = true
var x = 5 if found else "none"
```

This works:

```flywheel
bool found = true
var x = "5" if found else "none"
int? n = 5 if found else null
print x, n
```

## Messages explained here

- `'x if condition else y' needs a value of a concrete type`
- `'x if condition else y' needs instances, not class references; call the class to construct one`
- `the cases of a match expression have different types`
- `a match expression needs a value in every case`
- `a match expression with a null case needs the nullable type`
