<!-- errors
void function cannot return a value
constructors cannot return a value
*s cannot return a value
-->
# A void function returns no value

```text
void function cannot return a value
```

This function is declared `returns void`, or is a constructor, so `return` stands alone in it. Declare the type if callers need the value.

This causes it:

```flywheel
function log(string s) returns void
    return s
end
```

This works:

```flywheel
function log(string s) returns string
    return "log: " + s
end
print log("hi")
```

## Messages explained here

- `constructors cannot return a value`
- `…s cannot return a value`
