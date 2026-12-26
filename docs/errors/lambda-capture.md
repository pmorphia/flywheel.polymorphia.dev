<!-- errors
lambdas cannot capture '*' because it is a constructor or function reference; use the name directly
cannot assign to captured variable '*'; lambdas capture copies, so share state through an object or collection
-->
# A lambda cannot capture this name

```text
lambdas cannot capture '…' because it is a constructor or function reference; use the name directly
```

A lambda keeps values, and this variable names a class or a function itself. Use the original name inside the lambda.

To share something that changes between functions, keep it in an object or an array and capture that.

## Messages explained here

- `cannot assign to captured variable '…'; lambdas capture copies, so share state through an object or collection`
