<!-- errors
match requires at least one case
match requires at least one case*
expected the next case or 'end', got '*'
-->
# A match needs its cases

```text
match requires at least one case
```

Between `match value` and its `end` stand only `case` blocks and an `else`. Code that belongs to a case goes inside its `do`.

This causes it:

```flywheel
int n = 1
match n
end
```

This works:

```flywheel
int n = 1
match n
    case 1 do
        print "one"
    else do
        print "other"
end
```

## Messages explained here

- `expected the next case or 'end', got '…'`
