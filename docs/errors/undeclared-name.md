<!-- errors
undeclared identifier '*'
undeclared identifier '*' (declare it with var or a type)
undeclared identifier '*'; declarations require var, const, or a type
assignment to undeclared identifier '*'; use var or an explicit type
unknown name '*'
unknown variable '*'
-->
# Unknown name

```text
undeclared identifier '…'
```

No variable, function, class, or import has this name here. Check the spelling, including capitals. A variable has to be declared before it is used, and one declared inside a block exists only there.

This causes it:

```flywheel
count = 1
```

This works:

```flywheel
var count = 1
count = 2
print count
```

A library has to be imported first: `math.sqrt` needs `import math`.

## Messages explained here

- `assignment to undeclared identifier '…'; use var or an explicit type`
- `unknown name '…'`
- `unknown variable '…'`
