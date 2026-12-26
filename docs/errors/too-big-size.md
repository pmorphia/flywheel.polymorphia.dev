<!-- errors
collection repetition size overflow
string repetition size overflow
range size overflow
range is too large
range too large
range too large for flywheel.js
repeated tuple type exceeds 4096 positions
tuple index overflow
-->
# The result would be too large

```text
collection repetition size overflow
```

The requested text, list, or range would have more items than memory can hold. A `for` loop over a range does not build it, so loop in place of storing the numbers.

This causes it:

```flywheel
print ("ab" * 9223372036854775807).length
```

This works:

```flywheel
int sum = 0
for i in 0..<1000 do
    sum += i
end
print sum
```

## Messages explained here

- `string repetition size overflow`
- `range size overflow`
- `range is too large`
- `range too large`
- `repeated tuple type exceeds 4096 positions`
- `tuple index overflow`
