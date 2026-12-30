<!-- errors
* source for '*' not found (searched *
native imports cannot be wildcards
native imports cannot be wildcards*
native wildcard imports are supported only for html and svg
library modules cannot import files
library modules cannot import native sources
* is not in the compiled module
no importable functions in *
* holds a main program (*
JavaScript module '*' not found (imported by *
JavaScript modules import each other in a circle at *
import js needs --web*
--web would overwrite *
* source for '*' not found
-->
# Importing other languages

```text
… source for '…' not found (searched …
```

`import c name` compiles `name.c` from the folder of the importing file or of the main file. The functions are used with the module's name in front, so `.*` does not work.

This causes it:

```flywheel
import c geometry_not_here
```

This works:

```flywheel norun
import c geometry
print geometry.area(3.0, 4.0)
```

Only functions with types that Flywheel knows can be called. Some languages also need them marked: `pub` in Rust and Zig, a capital letter in Go, `bind(C)` in Fortran, and JSDoc types or a `.d.ts` file in JavaScript. JavaScript runs in the browser, so `import js` needs a program built with `flywheel --web`.

Which types can cross is described in [native imports](../modules.md#native-imports).

## Messages explained here

- `native imports cannot be wildcards`
- `native wildcard imports are supported only for html and svg`
- `library modules cannot import files`
- `library modules cannot import native sources`
- `… is not in the compiled module`
- `no importable functions in …`
- `… holds a main program ( …`
- `JavaScript module '…' not found (imported by …`
- `JavaScript modules import each other in a circle at …`
- `import js needs --web …`
- `--web would overwrite …`
