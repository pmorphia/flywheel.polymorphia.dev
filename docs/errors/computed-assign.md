<!-- errors
cannot assign into computed value '*'; it follows its expression
cannot assign to computed value '*'; it follows its expression
a computed value needs an expression: computed T name = expression
-->
# A computed value follows its expression

```text
cannot assign into computed value '…'; it follows its expression
```

A `computed` variable is worked out from its expression whenever that changes, so it cannot be assigned. Change the variables it depends on.

This causes it:

```flywheel
reactive int score = 0
computed bool winning = score >= 10
winning = true
```

This works:

```flywheel
reactive int score = 0
computed bool winning = score >= 10
score = 12
print winning
```

## Messages explained here

- `cannot assign to computed value '…'; it follows its expression`
- `a computed value needs an expression: computed T name = expression`
