<!-- errors
cannot compile * source *
importing * needs *on PATH
* needs `pkg-config` on PATH*
* needs the `*` *
unknown directive `flywheel: *
unknown platform `flywheel(*
--web needs Emscripten*
*: --web supports native imports written in C, *
importing * needs Linux or macOS*
cannot run gnustep-config *
cannot run go: *
cannot tell the version of go from *
import java needs a JDK*
cannot run javap: *
cannot load native module *
native '*' imports need a C* compiler: *
cannot compile *
-->
# Native code cannot be built

```text
cannot compile … source …
```

The source of a native import is compiled with your own tools, and one is missing or reported a mistake. The compiler's own message follows the first line.

What to do:

- For a mistake in the code, fix the line of the native source that the message names.
- For a missing tool, install it: a C++ compiler, `rustc`, `zig`, `swiftc`, `gfortran`, `go`, GNUstep for Objective-C on Linux, or a JDK for Java classes.
- For a missing package, install its development files, such as `libsdl3-dev`.

## Messages explained here

- `importing … needs …on PATH`
- `… needs 'pkg-config' on PATH`
- `unknown directive 'flywheel: …`
- `unknown platform 'flywheel( …`
- `--web needs Emscripten`
- `…: --web supports native imports written in C, …`
- `importing … needs Linux or macOS …`
- `cannot run gnustep-config …`
- `cannot run go: …`
- `cannot tell the version of go from …`
- `import java needs a JDK`
- `cannot run javap: …`
- `cannot load native module …`
- `native '…' imports need a C compiler: …`
