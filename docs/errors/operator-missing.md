<!-- errors
class * does not define operator *; declare `function operator *(...)`
struct * does not define operator *; declare `function operator *(...)`
* * does not define operator ..; declare *
class * does not define unary minus; declare `function operator -()`
class * does not support index assignment; declare *
class * cannot be indexed; declare *
* cannot be sliced; declare `function operator [](slice part)`
* has no '..<' range; '..<' takes integers, and '..' calls*
class *operator ..
struct *operator ..
the cells between two vectors are a range, a..b, not a:b
':' makes a slice of two integers, such as 1:5, or calls an operator : that a class or struct declares; got * and *
* has no operator *
-->
# The class does not define this operator

```text
class … does not define operator …; declare `function operator …(...)`
```

Operators work on your own types when the class declares what they mean, in a method named `operator` and the symbol. The operand on the left decides which method is used.

This causes it:

```flywheel
class Money
    int cents
end
print Money(1) + Money(2)
```

This works:

```flywheel
class Money
    int cents
    function operator +(Money other) returns Money
        return Money(this.cents + other.cents)
    end
end
print (Money(1) + Money(2)).cents
```

## Messages explained here

- `struct … does not define operator …; declare 'function operator …(...)'`
- `… … does not define operator ..; declare …`
- `class … does not define unary minus; declare 'function operator -()'`
- `class … does not support index assignment; declare …`
- `class … cannot be indexed; declare …`
- `… cannot be sliced; declare 'function operator [](slice part)'`
- `… has no '..<' range; '..<' takes integers, and '..' calls`
- `class …operator ..`
- `struct …operator ..`
- `the cells between two vectors are a range, a..b, not a:b`
- `':' makes a slice of two integers, such as 1:5, or calls an operator : that a class or struct declares; got … and …`
- `… has no operator …`
