<!-- errors
'super' is valid only in a method
'super' used outside a subclass method
super used outside a subclass method
'super' must be followed by a member, such as super.constructor(...) or super.speak()
'super' requires a base class; * has none
super.* must be called, such as super.*()
super calls take positional arguments only
constructors are called with super.constructor(...)
constructors are called with super.constructor(...)*
too many arguments to super.constructor for *
missing super.constructor argument for field '*'
super.constructor arguments cannot read 'this'
super.X.* needs a base class X
base class * has no method '*'
no base class of * has a method '*'
no base class of * has a member '*'
'*' is not a base class of *
-->
# How to use super

```text
'super' is valid only in a method
```

`super.method(...)` calls the version of a method that the base class has, and `super.constructor(...)` runs the base class's constructor. Both work only in methods of a class that extends another.

This causes it:

```flywheel
class Animal
    function speak() returns string
        return "..."
    end
end
class Dog extends Animal
    function speak() returns string
        return super.bark()
    end
end
print Dog().speak()
```

This works:

```flywheel
class Animal
    function speak() returns string
        return "..."
    end
end
class Dog extends Animal
    function speak() returns string
        return "Woof" + super.speak()
    end
end
print Dog().speak()
```

## Messages explained here

- `'super' used outside a subclass method`
- `super used outside a subclass method`
- `'super' must be followed by a member, such as super.constructor(...) or super.speak()`
- `'super' requires a base class; … has none`
- `super.… must be called, such as super.…()`
- `super calls take positional arguments only`
- `constructors are called with super.constructor(...)`
- `too many arguments to super.constructor for …`
- `missing super.constructor argument for field '…'`
- `super.constructor arguments cannot read 'this'`
- `super.X.… needs a base class X`
- `base class … has no method '…'`
- `no base class of … has a method '…'`
- `no base class of … has a member '…'`
- `'…' is not a base class of …`
