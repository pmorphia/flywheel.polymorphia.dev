<!-- errors
invalid assignment target
-->
# This cannot be assigned

```text
invalid assignment target
```

Only a variable, a field, or an element can stand on the left of `=`. The result of a call or a calculation has no place to store a value in. To compare two values, use `==`.

This causes it:

```flywheel
int a = 1
a + 1 = 2
```

This works:

```flywheel
int a = 1
a = a + 1
print a == 2
```
