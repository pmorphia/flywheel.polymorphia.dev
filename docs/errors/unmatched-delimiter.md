<!-- errors
unmatched closing delimiter
expected end of statement, got ')'
expected end of statement, got ']'
expected end of statement, got '}'
-->
# Closing bracket without an opening one

```text
unmatched closing delimiter
```

A `)`, `]`, or `}` closes nothing, or closes a bracket of another kind. Look for an extra bracket, or for one that should have been opened earlier.

This causes it:

```flywheel
print 1 + 2)
```

This works:

```flywheel
print (1 + 2)
```

## Messages explained here

- `expected end of statement, got ')'`
- `expected end of statement, got ']'`
- `expected end of statement, got '}'`
