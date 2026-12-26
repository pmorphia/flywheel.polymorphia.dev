<!-- errors
type:other
-->
# An error nothing caught

The program threw an error of its own type or name, or a plain value, and no `catch` was waiting for it, so the program ended. The first location in the traceback is the `throw`, and the ones below it are the calls that led there.

This causes it:

```flywheel
error OutOfStock(string item)
function buy(string item)
    throw OutOfStock(item) with "no {item} left"
end
buy("tea")
```

This works:

```flywheel
error OutOfStock(string item)
function buy(string item)
    throw OutOfStock(item) with "no {item} left"
end
try
    buy("tea")
catch OutOfStock e
    print e.message
end
```

An error type of your own can have its own page here: `error OutOfStock(string item) docs "https://example.com/errors/out-of-stock"`. The traceback then ends with that link. See [declaring error types](../errors.md#declaring-error-types).
