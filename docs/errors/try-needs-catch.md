<!-- errors
try requires catch or finally
try requires catch or finally*
-->
# try without catch or finally

```text
try requires catch or finally
```

A `try` block needs at least one `catch`, to handle an error, or a `finally`, to clean up. On its own it would do nothing.

This causes it:

```flywheel
try
    print int("x")
end
```

This works:

```flywheel
try
    print int("x")
catch NumericError e
    print "not a number:", e.message
end
```
