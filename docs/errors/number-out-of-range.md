<!-- errors
integer cast out of range
integer cast out of range: * does not fit *
floating cast out of range
floating cast out of range (*)
floating to integer cast out of range
floating to integer cast out of range (*)
integer out of range '*'
bigint * does not fit in int
*is not a Unicode scalar value
integer is not a Unicode scalar value
character code out of range
* is not a character code
-->
# The number does not fit the type

```text
integer cast out of range
```

A cast to a smaller type is checked, and this value is outside its range: `u8` holds 0 to 255, `i32` up to 2147483647. `inf` and `nan` have no integer form.

This causes it:

```flywheel
int n = 300
print u8(n)
```

This works:

```flywheel
import math
int n = 300
print u8(math.clamp(n, 0, 255))
print i32(n)
```

## Messages explained here

- `floating cast out of range`
- `floating to integer cast out of range`
- `integer out of range '…'`
- `bigint … does not fit in int`
- `…is not a Unicode scalar value`
- `integer is not a Unicode scalar value`
- `character code out of range`
- `… is not a character code`
