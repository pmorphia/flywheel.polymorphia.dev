<!-- errors
a byte is 0 to 255
a byte is 0 to 255, got *
encoding.xor needs a non-empty key
encoding.byte_at expects an int index
encoding.byte_slice expects int offsets
byte count must be in 0..67108864
secure random source failed
-->
# Working with bytes

```text
a byte is 0 to 255, got …
```

A byte is a number from 0 to 255, and one request for random bytes is limited to 64 MiB. Use `n % 256` for the lowest byte of a larger number.

This causes it:

```flywheel
import encoding
print encoding.byte(300)
```

This works:

```flywheel
import encoding
print encoding.byte_length(encoding.byte(300 % 256))
```

## Messages explained here

- `encoding.xor needs a non-empty key`
- `encoding.byte_at expects an int index`
- `encoding.byte_slice expects int offsets`
- `byte count must be in 0..67108864`
- `secure random source failed`
