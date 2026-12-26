<!-- errors
the constructor must assign required field '*'
the constructor must assign required field '*' of *
the constructor can return before assigning required field '*'
the constructor reads 'this' before assigning required field '*'
the constructor uses 'this' before assigning required field '*'
class * adds required field '*', so it must define a constructor
-->
# The constructor must set every field

```text
the constructor must assign required field '…'
```

A field without a default needs a value before the instance is used. Assign it at the start of the constructor, outside any `if` or loop, or give it a default.

This causes it:

```flywheel
class Dog
    string name
    int age
    constructor(string n)
        this.name = n
    end
end
```

This works:

```flywheel
class Dog
    string name
    int age = 0
    constructor(string n)
        this.name = n
    end
end
print Dog("Rex").age
```

## Messages explained here

- `the constructor can return before assigning required field '…'`
- `the constructor reads 'this' before assigning required field '…'`
- `the constructor uses 'this' before assigning required field '…'`
- `class … adds required field '…', so it must define a constructor`
