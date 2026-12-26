<!-- errors
throw Error with ... needs a specific type; use throw "Name" with "message" or declare one with *
-->
# Error is not a type to throw

```text
throw Error with ... needs a specific type; use throw "Name" with "message" or declare one with …
```

`Error` stands for every error in a `catch`. A thrown error needs a type of its own, so that code can catch just that one.

This causes it:

```flywheel
throw Error with "it broke"
```

This works:

```flywheel
error Broken
try
    throw Broken with "it broke"
catch Broken e
    print e.message
end
```

Errors you declare can link to your own documentation: `error Broken docs "https://example.com/broken"`. See [declaring error types](../errors.md#declaring-error-types).
