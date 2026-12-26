<!-- errors
len expects a string or collection
len() of *
this JSON value has no length
len expects a string or collection*
-->
# This value has no length

```text
len expects a string or collection
```

Strings and collections have a length. For the digits of a number, make a string of it first.

This causes it:

```flywheel
print len(12345)
```

This works:

```flywheel
print len(string(12345)), [1, 2].length
```

## Messages explained here

- `this JSON value has no length`
