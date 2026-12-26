<!-- errors
strings are immutable; build a new string instead
strings are immutable
cannot index-assign string
-->
# Strings cannot be changed

```text
strings are immutable; build a new string instead
```

A character of a string cannot be replaced in place. Make a new string and store that, or collect the parts in an array and join them.

This causes it:

```flywheel
string s = "cat"
s[0] = 'b'
```

This works:

```flywheel
string s = "cat"
s = "b" + s[1:]
print s
```

## Messages explained here

- `cannot index-assign string`
