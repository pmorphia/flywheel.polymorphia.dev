<!-- errors
a slice step cannot be 0
-->
# A slice step cannot be 0

```text
a slice step cannot be 0
```

The step says how far to go from one item to the next, so with 0 the slice would never end. Use a positive step, or a negative one to go backwards.

This causes it:

```flywheel
print [1, 2, 3][::0]
```

This works:

```flywheel
print [1, 2, 3][::2], [1, 2, 3][::-1]
```
