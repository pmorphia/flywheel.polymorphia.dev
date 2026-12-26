<!-- errors
cannot cast * to *
map cast requires *
map casts require *
map conversion needs [key, value] pairs
map entries must be pairs
map literal needs key: value pairs
cannot convert this value to a map
tuple cast length mismatch
scalar cast requires a single-item sequence
collection casts expect at most one value
cast nesting exceeds 128
cast expects exactly one argument
numeric cast requires a number or numeric string
expected * items, got *
expected a tuple of * items, got *
-->
# The value is not of that class

```text
cannot cast … to …
```

A checked cast found something else at run time. Ask first with `is`, or cast to the nullable type, which gives `null` when it does not fit.

This causes it:

```flywheel
class Animal
end
class Dog extends Animal
end
class Cat extends Animal
end
Animal pet = Cat()
var dog = pet as Dog
```

This works:

```flywheel
class Animal
end
class Dog extends Animal
end
class Cat extends Animal
end
Animal pet = Cat()
if pet is Dog run print "a dog"
print pet as Dog? == null
```

## Messages explained here

- `map cast requires …`
- `map casts require …`
- `map conversion needs [key, value] pairs`
- `map entries must be pairs`
- `map literal needs key: value pairs`
- `cannot convert this value to a map`
- `tuple cast length mismatch`
- `scalar cast requires a single-item sequence`
- `collection casts expect at most one value`
- `cast nesting exceeds 128`
- `cast expects exactly one argument`
- `numeric cast requires a number or numeric string`
- `expected … items, got …`
- `expected a tuple of … items, got …`
