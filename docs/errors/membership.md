<!-- errors
membership requires an array, homogeneous tuple, string, map, or a class with contains(x)
string membership requires a string or char
unsupported operand types for in: * and *
'in' is not supported for *
-->
# What in can search

```text
membership requires an array, homogeneous tuple, string, map, or a class with contains(x)
```

`x in y` looks for an item in an array or set, a key in a map, or text in a string. In a string, search for a string or a `char`, not a number.

This causes it:

```flywheel
print 5 in "12345"
```

This works:

```flywheel
print "5" in "12345", 5 in [1, 5]
```

## Messages explained here

- `string membership requires a string or char`
- `unsupported operand types for in: … and …`
- `'in' is not supported for …`
