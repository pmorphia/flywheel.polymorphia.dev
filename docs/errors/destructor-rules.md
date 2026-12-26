<!-- errors
a destructor takes no parameters
a destructor takes no parameters*
destructors cannot have access modifiers
destructors cannot have access modifiers*
-->
# Rules for destructors

```text
a destructor takes no parameters
```

A destructor is run by Flywheel when the instance is freed, never called by name. So it has no parameters and no `public` or `private`.

This causes it:

```flywheel
class File
    destructor(int code)
        print "closed"
    end
end
```

This works:

```flywheel
class File
    destructor
        print "closed"
    end
end
function use()
    var f = File()
end
use()
```

## Messages explained here

- `destructors cannot have access modifiers`
