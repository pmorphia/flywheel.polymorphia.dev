<!-- errors
integer overflow
integer overflow (*)
integer division overflow
integer division result out of range
integer overflow in math.*
abs of the minimum integer overflows
invalid sleep duration
-->
# Integer overflow

```text
integer overflow
```

An `int` holds 64 bits, up to 9223372036854775807. The result is larger, and Flywheel stops in place of continuing with a wrong number.

This causes it:

```flywheel
int n = 9223372036854775807
n += 1
```

This works:

```flywheel
import bigint
var n = bigint.of(9223372036854775807) + bigint.of(1)
print n
```

When an approximate result is enough, calculate with `double`.

## Messages explained here

- `integer division overflow`
- `integer division result out of range`
- `abs of the minimum integer overflows`
- `invalid sleep duration`
