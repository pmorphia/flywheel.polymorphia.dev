<!-- errors
match is not exhaustive (missing *); add an else branch
no case matched *
no case matches *
-->
# match does not cover every case

```text
match is not exhaustive (missing …); add an else branch
```

A `match` has to say what happens for every possible value. The message lists what is missing: add those cases, or an `else`.

This causes it:

```flywheel
enum Color
    Red, Green
end
var c = Color.Red
match c
    case Red do
        print "stop"
end
```

This works:

```flywheel
enum Color
    Red, Green
end
var c = Color.Red
match c
    case Red do
        print "stop"
    else do
        print "go"
end
```

## Messages explained here

- `no case matched …`
- `no case matches …`
