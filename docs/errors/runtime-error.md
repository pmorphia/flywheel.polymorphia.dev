<!-- errors
type:RuntimeError
-->
# RuntimeError

A `RuntimeError` is a problem that has no type of its own, such as an operation in the wrong state. The message says what happened, and the first location below it says where.

For example:

```flywheel
try
    throw RuntimeError with "not ready"
catch RuntimeError e
    print e.message
end
```
