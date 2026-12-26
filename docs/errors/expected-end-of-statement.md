<!-- errors
expected end of statement, got '*'
expected end of statement, got *
-->
# Expected end of statement

```text
expected end of statement, got '…'
```

A statement ended, but its line goes on. Each statement goes on its own line, or is separated by `;`. The cause is often a missing operator, comma, or `do`, or a call inside another expression that needs parentheses.

This causes it:

```flywheel
int a = 1 int b = 2
```

This works:

```flywheel
int a = 1
int b = 2; int c = 3
print a, b, c
```

## Messages explained here

- `expected end of statement, got …`
