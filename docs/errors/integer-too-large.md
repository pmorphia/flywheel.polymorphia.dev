<!-- errors
integer literal exceeds u64 range
integer literal * is too large
integer literal too large
-->
# Integer literal too large

```text
integer literal exceeds u64 range
```

An `int` holds 64 bits: up to 9223372036854775807. Literals above that are `u64`, up to 18446744073709551615, and nothing larger can be written as a literal.

This causes it:

```flywheel
var n = 99999999999999999999999
```

This works:

```flywheel
import bigint
var n = bigint.parse("99999999999999999999999")
print n
```

For approximate sizes, a `double` such as `1e23` is enough.

## Messages explained here

- `integer literal … is too large`
- `integer literal too large`
