<!-- errors
interfaces cannot declare *s
interfaces declare only function signatures
interfaces declare only function signatures*
-->
# What an interface can declare

```text
interfaces cannot declare …s
```

An interface lists the methods that a class must have, without bodies, fields, or constructors. For shared fields or code, use a base class.

This causes it:

```flywheel
interface Named
    string name
end
```

This works:

```flywheel
interface Named
    function name() returns string
end
class Dog implements Named
    function name() returns string
        return "Rex"
    end
end
Named n = Dog()
print n.name()
```

## Messages explained here

- `interfaces declare only function signatures`
