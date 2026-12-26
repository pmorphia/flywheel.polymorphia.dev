<!-- errors
throw requires a non-null value
cannot throw null
null and functions cannot be thrown
throw needs a non-empty error name
catch cannot use void
-->
# null cannot be thrown

```text
throw requires a non-null value
```

A thrown error must be a value that `catch` can receive: an error type, a named error, a string, a number, or an instance. `null`, functions, and nameless errors are not.

This causes it:

```flywheel
throw null
```

This works:

```flywheel
try
    throw ValueError with "nothing to work on"
catch ValueError e
    print e.message
end
```

## Messages explained here

- `cannot throw null`
- `null and functions cannot be thrown`
- `throw needs a non-empty error name`
- `catch cannot use void`
