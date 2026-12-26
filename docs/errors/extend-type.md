<!-- errors
extend expects a sequence of *
push expects one value
set.* expects another *
-->
# extend needs the same kind of items

```text
extend expects a sequence of …
```

`extend` adds every item of another array of the same type. `push` adds one item.

In Flywheel Lite, this causes it:

```flywheel
int[] xs = [1]
xs.extend(["a"])
```

This works:

```flywheel
int[] xs = [1]
xs.extend([2, 3])
xs.push(4)
print xs
```

## Messages explained here

- `push expects one value`
- `set.… expects another …`
