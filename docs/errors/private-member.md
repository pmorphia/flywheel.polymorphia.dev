<!-- errors
'*' is private in module '*'
'*' is private to module '*'
* '*' is private to class *
* '*' is protected: visible only in * and its subclasses
-->
# This member is private

```text
'…' is private in module '…'
```

A `private` member can be used only inside its own class, a `protected` one also in subclasses, and a `private` declaration only in its own file. Use a public method, or make the member public if others are meant to use it.

This causes it:

```flywheel
class Account
    private int balance = 0
end
print Account().balance
```

This works:

```flywheel
class Account
    private int balance = 0
    function total() returns int
        return this.balance
    end
end
print Account().total()
```

## Messages explained here

- `'…' is private to module '…'`
- `… '…' is private to class …`
- `… '…' is protected: visible only in … and its subclasses`
