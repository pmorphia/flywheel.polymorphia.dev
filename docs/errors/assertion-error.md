<!-- errors
type:AssertionError
-->
# AssertionError

A condition stated with `assert` was false: the program is in a state that its author ruled out. Look at the values in the condition just before this line.

For example:

```flywheel
int[] xs = [1]
assert xs.length > 0 "the list is empty"
print xs[0]
```
