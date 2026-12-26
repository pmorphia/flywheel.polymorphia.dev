<!-- errors
method '*' overrides * with a different signature
method '*' * different signature*
-->
# An override must keep the signature

```text
method '…' overrides … with a different signature
```

A method that replaces one of a base class must have exactly the same parameters and result, because callers use it through the base class.

This causes it:

```flywheel
class Animal
    function speak(int times) returns string
        return "..."
    end
end
class Dog extends Animal
    function speak() returns string
        return "Woof"
    end
end
```

This works:

```flywheel
class Animal
    function speak(int times) returns string
        return "..."
    end
end
class Dog extends Animal
    function speak(int times) returns string
        return "Woof ".repeat(times)
    end
end
print Dog().speak(2)
```

## Messages explained here

- `method '…' … different signature`
