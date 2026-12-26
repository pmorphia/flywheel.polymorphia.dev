<!-- errors
* has * field(s); the pattern lists *
*.* has * fields
a tuple of * elements never matches a pattern of *
an array pattern needs a tuple or array, not *
null pattern requires a nullable value
a destructuring pattern cannot match null
'*' is bound twice in one pattern
pattern has more fields than the value
pattern
pattern*
MatchError
-->
# This pattern does not fit the value

```text
… has … field(s); the pattern lists …
```

A pattern must have the shape of the value: as many names as the member has fields, brackets only for arrays and tuples, `null` only for nullable values. Skip a field with `_`.

This causes it:

```flywheel
enum Shape
    Rect(int width, int height)
    Empty
end
Shape s = Shape.Rect(2, 3)
match s
    case Shape.Rect(w) do
        print w
    else do
        print "empty"
end
```

This works:

```flywheel
enum Shape
    Rect(int width, int height)
    Empty
end
Shape s = Shape.Rect(2, 3)
match s
    case Shape.Rect(w, _) do
        print w
    else do
        print "empty"
end
```

## Messages explained here

- `a tuple of … elements never matches a pattern of …`
- `an array pattern needs a tuple or array, not …`
- `null pattern requires a nullable value`
- `a destructuring pattern cannot match null`
- `'…' is bound twice in one pattern`
- `pattern has more fields than the value`
- `MatchError`
