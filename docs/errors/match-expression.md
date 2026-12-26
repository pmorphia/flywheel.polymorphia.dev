<!-- errors
a match expression ends with 'else => value'
a match expression ends with 'else => value'*
a match expression's cases are 'case pattern => value'; use a match statement for 'do' blocks
a match expression's cases are 'case pattern => value'; use a match statement for 'do' blocks*
-->
# The form of a match expression

```text
a match expression ends with 'else => value'
```

When `match` gives a value, each case is `case pattern => value`, with one expression and no `do`. The `else`, when there is one, comes last.

This causes it:

```flywheel
int n = 1
string s = match n
    case 1 do
        "one"
    else => "many"
end
```

This works:

```flywheel
int n = 1
string s = match n
    case 1 => "one"
    else => "many"
end
print s
```

## Messages explained here

- `a match expression's cases are 'case pattern => value'; use a match statement for 'do' blocks`
