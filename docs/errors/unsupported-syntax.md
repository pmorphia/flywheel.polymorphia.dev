<!-- errors
unsupported statement
unsupported statement '*'
unsupported expression
unsupported expression '*'
invalid * expression
invalid constant tuple index division
an unexpected *
the arguments of *
not implemented yet (local modules are not supported)
-->
# A construct the compiler does not support

```text
unsupported statement
```

The code parsed, but means nothing at this place. Split the line into simpler statements to find the part that causes it. If the code looks right to you, please report it at https://github.com/pmorphia/flywheel/issues with the line.

`flywheel --check FILE` reports errors without running the program.

## Messages explained here

- `unsupported expression`
- `invalid … expression`
- `invalid constant tuple index division`
- `an unexpected …`
- `the arguments of …`
- `not implemented yet (local modules are not supported)`
