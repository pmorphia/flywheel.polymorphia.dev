<!-- errors
* is not a whole number of *; use float[*]
-->
# The units do not convert exactly

```text
… is not a whole number of …; use float[…]
```

`int` quantities stay exact, and one of these units is not a whole number of the other. Use a floating-point quantity.

This causes it:

```flywheel
unitns grid
unit grid.half = 2
unit grid.third = 3
int[grid] a = 1half
int[grid] b = 1third
print a + b
```

This works:

```flywheel
unitns grid
unit grid.half = 2
unit grid.third = 3
float[grid] a = 1half
float[grid] b = 1third
print a + b
```
