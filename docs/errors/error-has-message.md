<!-- errors
error types already have a message field
error types already have a message field*
-->
# Error types already have a message

```text
error types already have a message field
```

`error Name(...)` always adds the field `string message`, which `with` sets. Declare only the other fields.

This causes it:

```flywheel
error Failed(int code, string message)
```

This works:

```flywheel
error Failed(int code)
try
    throw Failed(7) with "no space left"
catch Failed e
    print e.code, e.message
end
```
