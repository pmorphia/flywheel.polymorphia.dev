<!-- errors
constructors are declared with constructor(...) ... end, not function init
constructors are declared with constructor(...) ... end, not function init*
-->
# Declaring a constructor

```text
constructors are declared with constructor(...) ... end, not function init
```

A constructor is written with the word `constructor`, without `function`. A method named `init` was the older way and is refused so that it is not skipped silently.

This causes it:

```flywheel
class Dog
    string name
    function init(string n)
        this.name = n
    end
end
```

This works:

```flywheel
class Dog
    string name
    constructor(string n)
        this.name = n
    end
end
print Dog("Rex").name
```
