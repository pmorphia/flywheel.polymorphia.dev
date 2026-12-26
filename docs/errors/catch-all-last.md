<!-- errors
catch-all must be the last catch clause
catch-all must be the last catch clause*
-->
# The catch-all must come last

```text
catch-all must be the last catch clause
```

`catch e` and `catch Error e` accept every error, so a `catch` after them could never run. Put the specific types first.

This causes it:

```flywheel
try
    print int("x")
catch e
    print "any"
catch NumericError e
    print "number"
end
```

This works:

```flywheel
try
    print int("x")
catch NumericError e
    print "number"
catch e
    print "any"
end
```
