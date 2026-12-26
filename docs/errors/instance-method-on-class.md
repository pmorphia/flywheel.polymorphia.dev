<!-- errors
* is an instance method; call it on an object
constructor reference '*' has no instance methods; construct an instance with () first
-->
# An instance method called on the class

```text
… is an instance method; call it on an object
```

The method works on an instance, and only the class was named. Make an instance first, or declare the method `static` if it needs none.

This causes it:

```flywheel
class Dog
    function speak() returns string
        return "Woof"
    end
end
print Dog.speak()
```

This works:

```flywheel
class Dog
    function speak() returns string
        return "Woof"
    end
    static function kinds() returns int
        return 340
    end
end
print Dog().speak(), Dog.kinds()
```

## Messages explained here

- `constructor reference '…' has no instance methods; construct an instance with () first`
