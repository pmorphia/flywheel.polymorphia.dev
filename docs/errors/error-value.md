<!-- errors
error constructor expects a message string
'*' is not an error type
testing.expect_error expects an error type and a function*
testing.expect_error needs a function without parameters
testing.assert_equal expects actual, expected, and an optional message
testing.assert expects *
-->
# Making an error value

```text
error constructor expects a message string
```

An error type is called with its message, a `string`: `FileError("missing")`. In a test, `testing.expect_error` takes the type and a function that should raise it.

This causes it:

```flywheel
import testing
testing.expect_error(5, function() => 1)
```

This works:

```flywheel
import testing
var e = testing.expect_error(ValueError, function() => 2 ** (0 - 1))
print e.message
```

## Messages explained here

- `'…' is not an error type`
- `testing.expect_error expects an error type and a function`
- `testing.expect_error needs a function without parameters`
- `testing.assert_equal expects actual, expected, and an optional message`
- `testing.assert expects …`
