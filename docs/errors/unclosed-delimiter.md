<!-- errors
unclosed delimiter
expected ')', got end of file
expected ']', got end of file
expected '}', got end of file
-->
# Unclosed bracket

```text
unclosed delimiter
```

A `(`, `[`, or `{` is never closed. The place shown is where the bracket opens, or where the file ends; the missing one is usually at the end of a line in between.

This causes it:

```flywheel
print (1 + 2
```

This works:

```flywheel
print (1 + 2)
```

## Messages explained here

- `expected ')', got end of file`
- `expected ']', got end of file`
- `expected '}', got end of file`
