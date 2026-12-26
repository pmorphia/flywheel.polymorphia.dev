<!-- errors
type:IndexError
-->
# IndexError

A position is outside an array, a string, or a similar sequence. Positions go from 0 to `length - 1`.

For example:

```flywheel
int[] xs = [1, 2, 3]
int i = 3
print xs[i] if i < xs.length else 0
```
