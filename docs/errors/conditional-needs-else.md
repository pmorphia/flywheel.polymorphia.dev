<!-- errors
'x if condition' needs 'else': x if condition else y
'x if condition' needs 'else': x if condition else y*
-->
# A conditional expression needs else

```text
'x if condition' needs 'else': x if condition else y
```

`x if condition else y` is a value, and it needs one for both outcomes. To do something only when a condition holds, use an `if` statement.

This causes it:

```flywheel
int n = 5
print "big" if n > 3
```

This works:

```flywheel
int n = 5
print "big" if n > 3 else "small"
if n > 3 run print "big"
```
