<!-- errors
nested calls require parentheses around their arguments
nested calls require parentheses around their arguments*
-->
# A call inside an expression needs parentheses

```text
nested calls require parentheses around their arguments
```

Only the outermost call of a statement may leave out its parentheses. A call inside another call or expression must have them, or it would not be clear which arguments belong to which call.

This causes it:

```flywheel
function double_it(int n) returns int
    return n * 2
end
print string double_it 4
```

This works:

```flywheel
function double_it(int n) returns int
    return n * 2
end
print string(double_it(4))
```
