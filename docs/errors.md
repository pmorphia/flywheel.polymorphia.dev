# Exceptions and typed Results

Looking for an error you got? The link at the end of its report leads to its page: see [errors explained](errors/index.md).

`throw expression` raises a typed value. `catch Type name` matches its type; `catch name` or `catch Error name` catches any error. A catch-all must be last. Primitive values, strings, class instances, and supported collection values can be thrown; null, void, and callable values cannot.

```flywheel
import fs

try
    var contents = fs.read("config.json")
    print contents
catch FileError error
    print "Read failed: {error.message}"
finally
    print "Finished"
end
```

Native runtime errors include `FileError`, `IndexError`, `KeyError`, `NumericError`, `AssertionError`, `JsonError`, `CastError`, `SelectorError`, `InputError`, `ProcessError`, `DesktopError`, `RegexError`, `NetworkError`, `ValueError` (invalid arguments and formats: format specs, destructuring lengths, frozen collections, parsing), `HttpError` (HTTP client failures), `DatabaseError` (SQLite), `NativeError` (C++ and Objective-C exceptions, Rust and Go panics, Zig, Swift, and Go errors, and JavaScript exceptions from [native imports](modules.md#native-imports)), `ResultError`, and `RuntimeError`. They expose `.message` and format as their message. Error constructors accept a string, for example `throw FileError("missing")`. Custom nominal class errors are matched exactly. `Error` is the universal catch type; builtin errors can also be assigned to an `Error` binding. Rethrowing a catch-all error preserves its original dynamic type.

### Declaring error types

`error Name` declares an error type; `error Name(int status, ...)` gives it fields. `throw Name with "message"` constructs it and sets its message, and `catch Name e` matches it exactly:

```flywheel
error BadInput
error HttpFailure(int status)

try
    throw HttpFailure(503) with "upstream down"
catch HttpFailure e
    print e.status, e.message      # 503 upstream down
end
```

- **What a declaration is:** an error type is a class with the declared fields (readonly) and a final `string message = ""` field.
- **Fields and messages:**
  - Fields are given to the constructor: `HttpFailure(503)`.
  - The message comes after `with`.
  - `throw BadInput` throws one with an empty message.
- **Other types with `with`:**
  - **Builtin error types:** `throw ValueError with "nope"`.
  - **Classes:** any class with a `string message` field.
- **Uncaught errors:** an uncaught error reports its type and message, `Flywheel runtime error: HttpFailure: upstream down`, followed by its [traceback](tooling.md#errors-and-tracebacks).

An error type can say where to read about it. Write `docs` and a link after the declaration, and the report of an uncaught error ends with it:

```flywheel
error OutOfStock(string item) docs "https://example.com/errors/out-of-stock"

throw OutOfStock("tea") with "no tea left"
```

```text
Flywheel runtime error: OutOfStock: no tea left
  at shop.fw:3:1 in <module>
    3 | throw OutOfStock("tea") with "no tea left"
      | ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
https://example.com/errors/out-of-stock
```

The link is a plain string without interpolation. It becomes a last readonly field, `string docs`, so a handler can show it as `e.docs`. Any other class that is thrown gets the same line from a `string docs` field with a value. `docs` stays usable as a name everywhere else.

Prefer declared error types to string names: a misspelled type in `catch` is a compile error, and the error can carry fields.

### Named errors and `assert`

`throw "Name" with "message"` raises an error named by a string, without declaring a type. `catch "Name" e` catches errors by name: errors thrown with that name, builtin errors of that type, and instances of a class with that name. The binding is optional (`catch "Name"`). If the name is a builtin error type (`catch "ValueError" e`), the binding has that type; otherwise it is an `Error`. Every error binding has `.name` (its type name as written in source) and `.message`:

```flywheel
function load(string key) returns string
    if key == "" do
        throw "EmptyKey" with "the key is empty"
    end
    return key
end

try
    load("")
catch "EmptyKey" e
    print e.name, e.message     # EmptyKey the key is empty
finally
    print "done"
end
```

Names are matched exactly (case-sensitive). When nothing in the program throws a name that a `catch "Name"` expects, and no class or builtin error has that name, the compiler warns. If a known name is close, the warning suggests it:

```
main.fw:8:1: warning: catch "EmptyKye" never matches: nothing in the program throws "EmptyKye" or has a class of that name; did you mean "EmptyKey"?
```

The check is skipped when the program throws a name computed at run time (`throw kind with "message"`).

`assert condition "message"` raises `AssertionError` with the message when the condition is false; the message may be left out (`assertion failed`) or separated by a comma, and `assert(condition, "message")` also works. The condition must be a `bool`.

```flywheel
assert count >= 0 "count cannot be negative"
```

There is no `raise` keyword; use `throw`.

`defer` (see [language](language.md#cleanup-with-defer)) registers cleanup that runs like `finally` when its block ends.

Errors propagate across native generated function calls, out of callbacks (sort comparators, desktop handlers, web handlers, map key `hash`/`equals`), and from a thread task to the thread that calls `join`. `finally` executes on normal completion, handled or unhandled errors, returns, and loop exits. A new return, throw, break, or continue from a finalizer supersedes the pending exit. A finalizer cannot see locals declared inside its try or catch bodies. Return expressions are evaluated before finalization and their referenced objects remain alive until the return completes or is abandoned.

Generated code checks a thread-local error channel after fallible native/runtime calls. C++ runtime exceptions are caught at the C ABI boundary and do not unwind through generated functions. Failed paths release crossed lexical scopes and temporary references; function propagation drops the ownership frame. Uncaught errors print to stderr with a [traceback](tooling.md#errors-and-tracebacks) and exit with status 1; `flywheel --error FILE` prints the last one again. Unbounded or too-deep recursion overflows the native stack; this is reported as `Flywheel runtime error: stack overflow` and exits with status 1, but it cannot be caught. Process termination and resource-exhaustion failures are not a recoverability guarantee.

## Result<T,E>

Results are explicit tagged values, separate from the exception channel:

```flywheel
function divide(int n, int d) returns Result<int, string>
    if d == 0 do
        return Result.error("division by zero")
    end
    return Result.ok(n // d)
end

var result = divide(42, 2)
if result.is_ok do
    print result.unwrap()
else do
    print result.error()
end
```

`Result.ok(value)` and `Result.error(value)` use an expected `Result<T,E>` type from a declaration, assignment, parameter, or annotated return. Without that context the compiler cannot infer the other variant and requests a type annotation. `.is_ok` / `.is_ok()` inspect the tag; `.is_error()` tests the error variant. `.unwrap()` and `.error()` retrieve their respective payloads and raise `ResultError` on the wrong variant. `match` handles both variants with `case ok value` and `case error e` and checks that both are covered. Payload ownership follows normal ARC rules.

`fs.read(path)` throws `FileError`. The separate `fs.try_read(path)` returns `Result<string,FileError>` for file failures; it does not silently change the semantics of `fs.read`. Other failures still propagate as exceptions. There is no automatic conversion between arbitrary thrown exceptions and Result values.
