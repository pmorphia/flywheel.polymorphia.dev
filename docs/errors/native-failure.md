<!-- errors
native function failed
-->
# Native code reported an error

```text
native function failed
```

A C++ exception, a Rust panic, or a Zig error left the imported function. Flywheel turns it into a `NativeError`, with the message when it had one.

For example:

```flywheel norun
import cxx engine
try
    engine.start()
catch NativeError e
    print "the engine did not start:", e.message
end
```
