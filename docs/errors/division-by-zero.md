<!-- errors
integer division by zero
division by zero
-->
# Division by zero

```text
integer division by zero
```

`//`, `%`, and integer division have no result when the right side is 0. Check the divisor first, and decide what the answer should be then: often there were no items to count.

This causes it:

```flywheel
int total = 10
int count = 0
print total // count
```

This works:

```flywheel
int total = 10
int count = 0
print total // count if count != 0 else 0
```

`/` always gives a floating-point number: `1.0 / 0.0` is `inf`, not an error.

## Messages explained here

- `division by zero`
