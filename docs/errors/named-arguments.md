<!-- errors
named arguments (*=...) work in calls of functions, methods, and constructors
* does not take named arguments
Java methods have no argument names
* has no parameter '*'
* has no parameter '*'*
named arguments (name=value) work in calls of functions, methods, and constructors
* has no parameter '*')
-->
# Named arguments

```text
named arguments (…=...) work in calls of functions, methods, and constructors
```

`f(name=value)` works for functions, methods, and constructors declared in Flywheel, with a name from the declaration. Library functions such as `math.max`, function values, and Java methods take positions only.

This causes it:

```flywheel
function greet(string name)
    print name
end
greet(nme="Ann")
```

This works:

```flywheel
function greet(string name, string mark = "!")
    print name + mark
end
greet(mark="?", name="Ann")
```

## Messages explained here

- `… does not take named arguments`
- `Java methods have no argument names`
- `… has no parameter '…'`
- `named arguments (name=value) work in calls of functions, methods, and constructors`
