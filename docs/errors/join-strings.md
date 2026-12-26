<!-- errors
string.join expects an array or homogeneous tuple
fs.join expects path parts
fs.join expects strings
-->
# join puts text between items

```text
string.join expects an array or homogeneous tuple
```

`", ".join(items)` and `items.join(", ")` connect the items of one array or tuple.

This causes it:

```flywheel
print ", ".join(5)
```

This works:

```flywheel
print ", ".join(["a", "b"]), [1, 2].join("-")
```

## Messages explained here

- `fs.join expects path parts`
- `fs.join expects strings`
