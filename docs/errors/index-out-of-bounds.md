<!-- errors
index out of bounds
array index out of bounds
string index out of bounds
child index out of range
map index out of bounds
tuple index out of bounds
remove_at index out of bounds*
insert index out of bounds
insert position * out of range for length *
array changed size during iteration
byte index * out of range
* index * is out of range 0..<*
-->
# Index out of bounds

```text
index out of bounds
```

Positions count from 0, so the last item of an array of 3 is number 2. An empty array has no items at all. Loop with `for item in items`, or compare with `.length` first.

This causes it:

```flywheel
int[] xs = [1, 2, 3]
print xs[3]
```

This works:

```flywheel
int[] xs = [1, 2, 3]
print xs[2], xs[xs.length - 1]
if xs.length > 3 run print xs[3]
```

## Messages explained here

- `array index out of bounds`
- `string index out of bounds`
- `child index out of range`
- `map index out of bounds`
- `tuple index out of bounds`
- `remove_at index out of bounds`
- `insert index out of bounds`
- `insert position … out of range for length …`
- `array changed size during iteration`
- `byte index … out of range`
- `… index … is out of range 0..< …`
