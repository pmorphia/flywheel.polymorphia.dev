<!-- errors
defer must be inside a function or block
defer must be inside a function or block*
defer requires a statement
defer requires a statement*
-->
# defer at the top level

```text
defer must be inside a function or block
```

`defer` runs its statement when the enclosing block ends, so it needs a block: a function, a loop, an `if`, or a `try`. At the top level of a file, put the code in a function or in `try` ... `finally`.

This causes it:

```flywheel
defer print "bye"
```

This works:

```flywheel
function work()
    defer print "bye"
    print "working"
end
work()
```

## Messages explained here

- `defer requires a statement`
