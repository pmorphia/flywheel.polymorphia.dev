<!-- errors
a slice with parts left out (xs[a:], xs[:b]) is written only inside brackets
a slice with parts left out (xs[a:], xs[:b]) is written only inside brackets*
-->
# An open slice needs brackets

```text
a slice with parts left out (xs[a:], xs[:b]) is written only inside brackets
```

`xs[2:]` leaves out an end because the array supplies it. A slice stored on its own has no array to ask, so it needs both numbers.

This causes it:

```flywheel norun
var s = (2:)
```

This works:

```flywheel
int[] xs = [1, 2, 3, 4]
var s = 2:4
print xs[2:], xs[s]
```
