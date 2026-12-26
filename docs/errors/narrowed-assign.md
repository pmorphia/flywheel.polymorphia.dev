<!-- errors
cannot assign to '*' while it is narrowed by 'is'; use a new variable
-->
# Assigning a variable that is narrowed

```text
cannot assign to '…' while it is narrowed by 'is'; use a new variable
```

Inside `if pet is Dog`, `pet` counts as a `Dog`. Another value could break that, so it cannot be assigned there. Store the new value in a different variable.

This causes it:

```flywheel
class Animal
end
class Dog extends Animal
end
function f(Animal pet)
    if pet is Dog do
        pet = Animal()
    end
end
f(Dog())
```

This works:

```flywheel
class Animal
end
class Dog extends Animal
end
function f(Animal pet)
    var next = pet
    if pet is Dog do
        next = Animal()
    end
    print next is Dog
end
f(Dog())
```
