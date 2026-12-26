<!-- errors
cannot implicitly convert * to *; check for null, use 'otherwise', or cast explicitly
cannot assign null to non-nullable *
operator '*' requires non-null operands; check for null or use 'otherwise'
-->
# A nullable value where null is not allowed

```text
cannot implicitly convert … to …; check for null, use 'otherwise', or cast explicitly
```

`int?` may hold `null`, and `int` may not. Give a fallback with `otherwise`, or check first: after `if x != null`, `x` counts as an `int` inside the block.

This causes it:

```flywheel
int? found = null
int n = found
```

This works:

```flywheel
int? found = null
int n = found otherwise 0
print n
if found != null do
    print found + 1
end
```

## Messages explained here

- `cannot assign null to non-nullable …`
- `operator '…' requires non-null operands; check for null or use 'otherwise'`
