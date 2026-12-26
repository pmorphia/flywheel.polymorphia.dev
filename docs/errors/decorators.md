<!-- errors
decorators apply to functions and classes
decorators apply to functions and classes*
decorators apply to top-level functions and classes
decorators apply to top-level functions and classes*
generic functions cannot be decorated
-->
# Where decorators can stand

```text
decorators apply to functions and classes
```

A decorator is a function written before `function` or `class` on the same line, at the top level of a file. Methods, variables, and generic functions cannot have one.

This causes it:

```flywheel
function twice(function(int) returns int f) returns function(int) returns int
    return function(int x) => f(f(x))
end
class Counter
    twice function next(int x) returns int
        return x + 1
    end
end
```

This works:

```flywheel
function twice(function(int) returns int f) returns function(int) returns int
    return function(int x) => f(f(x))
end
twice function inc(int x) returns int
    return x + 1
end
print inc(5)
```

## Messages explained here

- `decorators apply to top-level functions and classes`
- `generic functions cannot be decorated`
