<!-- errors
native function failed
-->
# Native code reported an error

```text
native function failed
```

A C++ or Objective-C exception, a Rust or Go panic, a Zig, Swift, or Go error, or a JavaScript exception or rejected promise left the imported function. Flywheel turns it into a `NativeError`, with the message when it had one.

For example:

```flywheel norun
import cxx engine
try
    engine.start()
catch NativeError e
    print "the engine did not start:", e.message
end
```
