<!-- errors
expected an index
expected an index*
-->
# Empty brackets

```text
expected an index
```

Indexing needs a position, a key, or a slice between the brackets.

This causes it:

```flywheel
int[] xs = [1, 2, 3]
print xs[]
```

This works:

```flywheel
int[] xs = [1, 2, 3]
print xs[0], xs[1:]
```
