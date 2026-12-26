<!-- errors
function '*' does not match type *
constructor * does not match type *
* takes * parameter(s)
* takes the wrong number of parameters
* expects a function
* expects a function taking *
map expects a function returning a value
reduce function must return its accumulator type
-->
# The function has the wrong signature

```text
function '…' does not match type …
```

A function passed as a value must have exactly the parameters and the result that the other side will use. The message shows both types.

This causes it:

```flywheel
function shout(string s) returns string
    return s.upper()
end
function(int) returns string f = shout
```

This works:

```flywheel
function shout(string s) returns string
    return s.upper()
end
function(string) returns string f = shout
print f("hi"), [1, 2].map(function(int n) => n * 2)
```

## Messages explained here

- `constructor … does not match type …`
- `… takes … parameter(s)`
- `… takes the wrong number of parameters`
- `… expects a function`
- `map expects a function returning a value`
- `reduce function must return its accumulator type`
