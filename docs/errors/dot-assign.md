<!-- errors
'.=' expects a member after it, such as 'name .= upper()'
'.=' expects a member after it, such as 'name .= upper()'*
-->
# .= needs a member

```text
'.=' expects a member after it, such as 'name .= upper()'
```

`x .= member` means `x = x.member`: it calls a method on `x`, or reads a field, and stores the result back in `x`. To store any other value, use `=`.

This causes it:

```flywheel
string name = "ann"
name .= "bob"
```

This works:

```flywheel
string name = "ann"
name .= upper()
print name
```
