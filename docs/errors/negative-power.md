<!-- errors
an integer power needs an exponent of 0 or more; write double(*
bigint.pow needs a non-negative exponent
-->
# An integer power needs an exponent of 0 or more

```text
an integer power needs an exponent of 0 or more; write double( …
```

`2 ** -1` is one half, which an `int` cannot hold. Make the base a `double` to get a fraction.

This causes it:

```flywheel
int e = -1
print 2 ** e
```

This works:

```flywheel
int e = -1
print 2.0 ** e
```

## Messages explained here

- `bigint.pow needs a non-negative exponent`
