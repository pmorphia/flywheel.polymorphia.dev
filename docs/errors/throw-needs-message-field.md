<!-- errors
throw ... with needs an error type with a message field; declare one with *
throw ... with needs the message field of * to be a string
-->
# This class has no message to set

```text
throw ... with needs an error type with a message field; declare one with …
```

`throw Type with "text"` stores the text in the field `string message`, which this class does not have. Declare the type with `error`, which adds the field, or add it to the class.

This causes it:

```flywheel
class Broken
    int code = 0
end
throw Broken with "no"
```

This works:

```flywheel
error Broken(int code)
try
    throw Broken(5) with "no"
catch Broken e
    print e.code, e.message
end
```

## Messages explained here

- `throw ... with needs the message field of … to be a string`
