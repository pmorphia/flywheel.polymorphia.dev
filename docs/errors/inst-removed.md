<!-- errors
'inst' was removed: write this.*
-->
# inst is now this

```text
'inst' was removed: write this. …
```

Inside a method, the instance is `this`: `this.name`. The older keyword `inst` is no longer accepted.

This causes it:

```flywheel
class Dog
    string name
    function speak() returns string
        return inst name
    end
end
```

This works:

```flywheel
class Dog
    string name
    function speak() returns string
        return this.name
    end
end
print Dog("Rex").speak()
```
