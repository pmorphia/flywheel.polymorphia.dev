<!-- errors
'which' filters an array, tuple, or set, not *
'which' filters an array, tuple, or set
'which' condition must be bool
'which' condition must be bool, got *
'which' expects a condition, such as 'which .age >= 18' or 'which > 10'
'which' expects a condition, such as 'which .age >= 18' or 'which > 10'*
-->
# Filtering with which

```text
'which' filters an array, tuple, or set, not …
```

`items which condition` keeps the items for which the condition is true. It starts with an operator (`> 10`), or with a member of the item (`.age >= 18`).

This causes it:

```flywheel
print 30 which > 10
```

This works:

```flywheel
print [1, 12, 30] which > 10
print ["a", "bcd"] which .length > 1
```

## Messages explained here

- `'which' condition must be bool`
- `'which' expects a condition, such as 'which .age >= 18' or 'which > 10'`
