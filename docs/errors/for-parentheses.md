<!-- errors
use 'for item in items do'; parentheses are not allowed around the binding
use 'for item in items do'; parentheses are not allowed around the binding*
-->
# No parentheses around the for binding

```text
use 'for item in items do'; parentheses are not allowed around the binding
```

`for` is written without parentheses: `for item in items do`. To count, loop over a range.

This causes it:

```flywheel
for (i in 0..<3) do
    print i
end
```

This works:

```flywheel
for i in 0..<3 do
    print i
end
```
