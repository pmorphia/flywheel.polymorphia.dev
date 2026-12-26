<!-- errors
field '*' is readonly; it can be set only in the constructor of *
readonly applies to fields
readonly applies to fields*
cannot assign to '*' on *
cannot assign to '*' imported from another module
cannot assign to '*.*'
cannot assign to member '*' of *
cannot assign to *.*
cannot assign to '*'
-->
# A readonly field is set once

```text
field '…' is readonly; it can be set only in the constructor of …
```

A `readonly` field gets its value when the instance is made and keeps it. Make a new instance with the other value, or remove `readonly`.

This causes it:

```flywheel
class User
    readonly string id
end
var u = User("a1")
u.id = "b2"
```

This works:

```flywheel
class User
    readonly string id
end
var u = User("a1")
u = User("b2")
print u.id
```

## Messages explained here

- `readonly applies to fields`
- `cannot assign to '…' on …`
- `cannot assign to '…' imported from another module`
- `cannot assign to '….…'`
- `cannot assign to member '…' of …`
- `cannot assign to …. …`
