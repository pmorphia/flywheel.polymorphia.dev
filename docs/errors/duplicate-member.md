<!-- errors
class * already has a *
duplicate field '*'
duplicate static member '*'
field '*' is already declared by base class '*'
base classes of * both declare a field '*'
-->
# Two members with one name

```text
class … already has a …
```

Each member of a class needs a name of its own, also different from the fields of its base classes. Methods cannot be overloaded by their parameters.

This causes it:

```flywheel
class Animal
    string name = ""
end
class Dog extends Animal
    string name = "Rex"
end
```

This works:

```flywheel
class Animal
    string name = ""
end
class Dog extends Animal
    string nickname = "Rex"
end
print Dog().nickname
```

## Messages explained here

- `duplicate field '…'`
- `duplicate static member '…'`
- `field '…' is already declared by base class '…'`
- `base classes of … both declare a field '…'`
