<!-- errors
value of type * is not callable
* is not callable
called a null function value
calling a null value
the result of a call
-->
# This value is not a function

```text
value of type … is not callable
```

Parentheses after a value call it, but this value is not a function or a class. A variable may be hiding a function of the same name, or an operator is missing before the `(`.

This causes it:

```flywheel
int n = 5
print n(3)
```

This works:

```flywheel
int n = 5
print n * (3)
```

## Messages explained here

- `… is not callable`
- `called a null function value`
- `calling a null value`
- `the result of a call`
