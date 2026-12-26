<!-- errors
split separator cannot be empty; use chars() instead
replace() requires a non-empty search string
-->
# An empty search text

```text
split separator cannot be empty; use chars() instead
```

Empty text is found between any two characters, so splitting at it or replacing it has no useful meaning. Use `chars()` to get single characters.

This causes it:

```flywheel
print "abc".split("")
```

This works:

```flywheel
print "abc".chars(), "a,b".split(",")
```

## Messages explained here

- `replace() requires a non-empty search string`
