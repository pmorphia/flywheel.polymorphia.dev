<!-- errors
internal error in generated code: * (line *)
internal error in generated unit code: * at line *
internal: the prelude has no '*'
internal: the prelude is not loaded
the prelude (slice) is not loaded
invalid bytecode
invalid value kind
null collection
null length
negative object size
invalid pattern
flywheel.js internal error: *
-->
# Error inside Flywheel itself

```text
internal error in generated code: … (line …)
```

Something went wrong in Flywheel, not in your program. The code that triggers it can usually be rewritten to avoid it, for example by splitting the line that is shown.

What to do:

- Update to the latest version: `flywheel --update`.
- If it still happens, report it at https://github.com/pmorphia/flywheel/issues with the smallest program that shows it.

## Messages explained here

- `internal error in generated unit code: … at line …`
- `internal: the prelude has no '…'`
- `internal: the prelude is not loaded`
- `the prelude (slice) is not loaded`
- `invalid bytecode`
- `invalid value kind`
- `null collection`
- `null length`
- `negative object size`
- `invalid pattern`
- `flywheel.js internal error: …`
