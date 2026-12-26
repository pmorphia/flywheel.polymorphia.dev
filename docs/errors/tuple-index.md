<!-- errors
tuple indices must be compile-time integers
heterogeneous tuple repetition needs a constant count; cast to a homogeneous collection first
tuple length does not match declared type
heterogeneous collection needs an explicit target element type
-->
# A tuple's index must be a constant

```text
tuple indices must be compile-time integers
```

The items of this tuple have different types, so the compiler has to know which one is read. Write the number itself, or take the tuple apart.

This causes it:

```flywheel
var pair = [1, "a"]
for i in 0..1 do
    print pair[i]
end
```

This works:

```flywheel
var pair = [1, "a"]
print pair[0], pair[1]
var (number, letter) = pair
print number, letter
```

## Messages explained here

- `heterogeneous tuple repetition needs a constant count; cast to a homogeneous collection first`
- `tuple length does not match declared type`
- `heterogeneous collection needs an explicit target element type`
