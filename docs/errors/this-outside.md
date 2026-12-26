<!-- errors
'this' is valid only in an instance method
'this' is only valid inside methods
'this' used outside a method
operators cannot be static
operators cannot be static*
-->
# this outside a method

```text
'this' is valid only in an instance method
```

`this` is the instance a method was called on. A plain function, the top level, and a `static` method have none: give them the instance as a parameter.

This causes it:

```flywheel
class Dog
    string name = "Rex"
    static function show() returns string
        return this.name
    end
end
```

This works:

```flywheel
class Dog
    string name = "Rex"
    static function show(Dog d) returns string
        return d.name
    end
end
print Dog.show(Dog())
```

## Messages explained here

- `'this' is only valid inside methods`
- `'this' used outside a method`
- `operators cannot be static`
