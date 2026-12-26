<!-- errors
* expects * argument(s)
* expects  argument(s)
* expects  arguments
* expects * arguments
* expects  to *
* expects  to
* expects one key
* expects a value and an optional base
* expects an optional bool deep flag
* expects * to * argument*
* expects * argument*, got *
* expects no arguments
function value expects * argument(s)
* expects one argument
* expects one value
* expects at least two values
* expects end or start,end
* expects exactly one argument
* takes one value
* takes * argument*, got *
* takes at most * argument*, got *
* expects * arguments and an optional host
gc.threshold expects *
* got * argument*
wrong number of arguments*
too many arguments to *
too many arguments for *
too many constructor arguments for *
-->
# Wrong number of arguments

```text
… expects … argument(s)
```

The call gives more or fewer values than the function takes. Compare it with the declaration: parameters without a default are required, the others may be left out from the end.

This causes it:

```flywheel
function add(int a, int b) returns int
    return a + b
end
print add(1, 2, 3)
```

This works:

```flywheel
function add(int a, int b = 0) returns int
    return a + b
end
print add(1, 2), add(1)
```

## Messages explained here

- `… expects … arguments`
- `… expects one key`
- `… expects a value and an optional base`
- `… expects an optional bool deep flag`
- `… expects no arguments`
- `function value expects … argument(s)`
- `… expects one argument`
- `… expects one value`
- `… expects at least two values`
- `… expects end or start,end`
- `… expects exactly one argument`
- `… takes one value`
- `… takes at most … argument, got …`
- `gc.threshold expects …`
- `wrong number of arguments`
- `too many arguments to …`
- `too many arguments for …`
- `too many constructor arguments for …`
