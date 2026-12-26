<!-- errors
'*' declares one variable at a time
-->
# One variable per declaration

```text
'…' declares one variable at a time
```

A `reactive` or `computed` declaration names a single variable, so write one line for each. Only `var` and `const` take a tuple or array apart.

This causes it:

```flywheel
reactive var (a, b) = [1, 2]
```

This works:

```flywheel
reactive int a = 1
reactive int b = 2
var (c, d) = [3, 4]
print a, b, c, d
```
