<!-- errors
index must be int
a slice with an end left out has no numbers of its own; use positions(length)
sequence indices must be integers
string indices must be integers
slice bounds must be integers
slice parts are integers, got *
an integer
an int
-->
# Indexes are integers

```text
index must be int
```

Positions in an array or a string are `int`s. `/` gives a floating-point number: use `//` to calculate a position.

In Flywheel Lite, this causes it:

```flywheel
int[] xs = [1, 2, 3, 4]
print xs[xs.length / 2]
```

This works:

```flywheel
int[] xs = [1, 2, 3, 4]
print xs[xs.length // 2]
```

## Messages explained here

- `a slice with an end left out has no numbers of its own; use positions(length)`
- `sequence indices must be integers`
- `string indices must be integers`
- `slice bounds must be integers`
- `slice parts are integers, got …`
