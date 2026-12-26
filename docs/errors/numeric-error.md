<!-- errors
type:NumericError
-->
# NumericError

A calculation has no correct result: a division by zero, a number that does not fit its type, or text that is not a number.

For example:

```flywheel
try
    print int("12a")
catch NumericError e
    print "not a number"
end
```
