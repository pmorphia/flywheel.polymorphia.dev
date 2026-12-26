<!-- errors
array literal too large
assignment target too deep
block too large to jump over
comparison chain is too long
comparison chain is too long*
loop body too large
loops nested too deeply
string has too many parts
too many arguments
too many captured variables in one closure
too many constants in one function
too many local variables in one function
try statements nested too deeply
too many nested try blocks
too many names*
too many parameters for named arguments
-->
# Too large for Flywheel Lite

```text
array literal too large
```

Flywheel Lite compiles each function to compact bytecode, which limits how many variables, constants, and nested blocks one function can have. The compiler has no such limits.

What to do:

- Move part of the function into functions of its own.
- Read large tables from a file (`json.load`, `csv`) in place of writing them as literals.
- Or run the program with the [Flywheel compiler](../../README.md).

## Messages explained here

- `assignment target too deep`
- `block too large to jump over`
- `comparison chain is too long`
- `loop body too large`
- `loops nested too deeply`
- `string has too many parts`
- `too many arguments`
- `too many captured variables in one closure`
- `too many constants in one function`
- `too many local variables in one function`
- `try statements nested too deeply`
- `too many nested try blocks`
- `too many names`
- `too many parameters for named arguments`
