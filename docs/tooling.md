# Tooling

## Command line

Every `flywheel` command is a flag. Without a mode flag, the source file is compiled and run: `flywheel app.fw a b` (or `fw app.fw a b`, the short name installed beside `flywheel`) runs `app.fw` with the program arguments `a b`. Arguments that start with `-` are Flywheel's own; program arguments that start with `-` go after `--` (`flywheel app.fw -- -v`).

| Flag | Does |
| --- | --- |
| `-r`, `--run` | compile and run (the default) |
| `-b`, `--build` | write an executable (`-o FILE`) |
| `-w`, `--web` | build for the browser: `FILE.html`, `.js`, `.wasm`, and `.data` (see [the web](web.md)) |
| `-j`, `--jar` | build a `.jar` that runs with `java -jar` (see [Jars](#jars)) |
| `-n`, `--native` | with `--jar`: put native code in the jar |
| `-c`, `--check` | type-check without running (`--emit-ir FILE`) |
| `-d`, `--desktop` | show the returned page in a window |
| `-s`, `--serve` | serve the returned page over HTTP (`--port N`, `--host H`) |
| `-e`, `--export` | write the returned value to a file |
| `-D`, `--debug` | print the returned value and run time |
| `-t`, `--test` | test mode (see [Testing](#testing)) |
| `-f`, `--format` | format files (`-c` or `--check`: only report) |
| `--doc` | write HTML documentation |
| `--repl`, `--lsp`, `--self-test` | interactive session, language server, the compiler's test suite |
| `-u`, `--update` | reinstall from flywheel.polymorphia.dev |
| `-v`, `--version` | print the version |
| `-h`, `--help` | print the usage |
| `-x CODE`, `--source CODE` | run CODE instead of a file |
| `-o FILE`, `-O0`..`-O3`, `-g` | output file, optimization level, debug information |
| `--hot` | reload changed source files while the program runs (see [Hot reload](#hot-reload)) |

Short flags combine and may come before or after the file: `flywheel -bO3 app.fw -o app`, `flywheel app.fw -vt`. `--desktop` and `--serve` together show the page in a window and serve it at the same time (requests are handled one at a time with the window's callbacks, so the served page shows the window's current state). `--update`, `--version`, and `--help` run first and in that order, so

```sh
flywheel main.fw -dvust
```

updates Flywheel, prints the new version, then runs `main.fw` in test mode as a desktop app while serving it locally. Other modes cannot be combined (`flywheel -bc` is an error); `--built` is accepted for `--build`. The old command words (`flywheel build app.fw`) are reported with the flag to use instead.

A directory in place of a source file stands for its `source.fw`: `flywheel app` (like `flywheel --check app`, or `flywheel --build app`, which writes the executable `app/app`) uses `app/source.fw`, whose imports resolve beside it.

## Testing

`flywheel --test [files or directories] [-O0..3]` (`-t`) discovers test files named `test_*.fw` or `*_test.fw` (or `.fly`), recursively under the given directories (default: the current directory, skipping `build` and hidden directories). In each file, every top-level function whose name starts with `test_` and that takes no arguments is a test. Each test runs in turn; a failure or error is reported and the remaining tests still run.

Combined with another mode, `--test` is test mode for one program: its `test_*` functions run right before its first top-level `return` (at the end when there is none), and the program stops with an `AssertionError` if any of them fails. `flywheel --desktop --test app.fw` checks the tests and then shows the page; `flywheel -bt app.fw` builds an executable that runs them.

```flywheel
import testing

function add(int a, int b) returns int
    return a + b
end

function test_add() returns void
    testing.assert_equal(add(2, 3), 5)
end

function test_upper() returns void
    testing.assert("abc".upper() == "ABC", "upper-casing")
end
```

```text
$ flywheel --test
./test_math.fw
  ok   test_add
  ok   test_upper
1 test file(s), 0 failed
```

`testing.assert(condition, message)`, `testing.assert_equal(actual, expected, message)`, and `testing.fail(message)` raise `AssertionError`; any other uncaught error also fails the test. The command exits with status 1 when any test fails. The file's own top-level statements run first, as in an ordinary program. `testing.live_objects()` supports leak assertions.

### Expected errors

`testing.expect_error(ErrorType, function)` calls a function without parameters and requires it to raise `ErrorType` (or a subtype); it returns the error so its message can be checked. When nothing is raised, it fails with `AssertionError`; a different error propagates unchanged.

```flywheel
import testing

function test_parse_rejects_text() returns void
    var e = testing.expect_error(CastError, function() => int("x"))
    testing.assert(e.message.contains("integer"))
end
```

### Fixtures

Zero-argument functions with these names in a test file run around the tests:

| Function | Runs |
|---|---|
| `setup` | before each test |
| `teardown` | after each test, even when it fails (a failing teardown fails the test) |
| `setup_all` | once, before the first test |
| `teardown_all` | once, after the last test |

### Coverage

`flywheel --test --coverage` counts how often each source line runs. After the tests it prints, for every non-test source file that was compiled, the covered and total lines and the line numbers never run, and writes `coverage.lcov` (LCOV format, for editors and coverage services) in the current directory. Library modules are not counted.

```text
coverage:
  shapes.fw  3/4 lines (75%)  missed: 9
  total  3/4 lines (75%); wrote coverage.lcov
```

Lines are statements: a line counts when any statement starting on it runs. Bodies of generic functions count once they are instantiated.

The compiler's own regression suite (Python, in `tests/`) runs with `flywheel --self-test` or `ctest --test-dir build`.

## Formatting

`flywheel --format file...` (`-f`) re-indents files in place by block structure with four spaces per level; `flywheel --format --check file...` (`-fc`) only reports files that would change (exit status 1). Continuation lines (open brackets, trailing operators, `\`) get one extra level, lambda bodies inside call arguments are indented once, and trailing whitespace and extra blank lines at the end of the file are removed.

The formatter only changes indentation and trailing whitespace. Lines that start inside a multi-line string or markup literal are left exactly as written, so formatting never changes program output.

## Errors and tracebacks

An uncaught error prints its type and message, then a traceback: where it was thrown, then each call that led there, innermost first. Every location shows its source line with the failing range marked: `^` under the operator, call, or member that failed and `~` under the rest of its expression. Recursion is folded:

```text
$ flywheel totals.fw
Flywheel runtime error: NumericError: integer division by zero
  at totals.fw:2:14 in divide
    2 | return a // b
      |        ~~^^~~
  at totals.fw:8:18 in compute
    8 | total += divide(100, x)
      |          ^^^^^^^^^^^^^^
  at totals.fw:13:7 in <module>
   13 | print compute([1, 2, 0])
      |       ^^^^^^^^^^^^^^^^^^
  learn more: https://flywheel.polymorphia.dev/#/errors/division-by-zero
```

The last line links to an article about the error, with an example that causes it and one that works. Compile errors have it too. All the articles are listed in [errors explained](errors/index.md). An error type of your own can [name its own page](errors.md#declaring-error-types); without one, the link explains uncaught errors in general. Caught errors print nothing, and nothing is downloaded: the compiler and the runtime contain the list of articles.

Compile errors show their line the same way, with `^` under the column. Output is colored when standard error is a terminal; `NO_COLOR=1` turns color off and `FORCE_COLOR=1` turns it on. Paths inside the working directory are shown relative to it.

`flywheel --error SOURCE` (`-E`) prints the last error SOURCE stopped with, compile or runtime, and when it happened, for example after a program cleared the terminal or ran in a window:

```text
$ flywheel -E totals.fw
last error of totals.fw, 2026-11-20 14:03:12:
Flywheel runtime error: NumericError: integer division by zero
  at totals.fw:2:14 in divide
  at totals.fw:8:18 in compute
  at totals.fw:13:7 in <module>
```

The record keeps the message and locations only, never source lines: it lives in `$XDG_STATE_HOME/flywheel/errors` (by default `~/.local/state`; `%LOCALAPPDATA%` on Windows), one file per source file, replaced by its next error. Code given with `-x`, standard input, and URLs are not recorded, and a program built with `--build` keeps nothing when it runs on its own. [Flywheel Lite](https://github.com/pmorphia/flywheel-lite) (`fwl -E`) and flywheel.js (`flywheel-js -E`) print the same tracebacks and keep their own records.

## Debugging

`flywheel --build -g` (and `-g` when running or with `--check`) emits DWARF line tables for functions, methods, lambdas, and the program body, so native debuggers can set breakpoints by Flywheel source line and show Flywheel locations in backtraces:

```sh
flywheel --build -g app.fw -o app
gdb ./app
(gdb) break app.fw:12
(gdb) run
(gdb) bt
```

Locals and parameters are described too. Numbers, `bool`, `char`, and enums show their values; strings, collections, and objects are pointers to runtime objects, which the runtime can format:

```text
(gdb) info locals
total = 10
label = 0x555555743440
(gdb) print fw_debug_format(label)
$1 = "sum"
```

## Race detection

`flywheel --race` (also with `--build` and `--test`) builds the program with a data race detector. While the program runs, every read and write of an array, map, set, class instance, captured variable, or module global is checked against earlier accesses from other threads. Accesses are ordered by `thread.spawn` and `join`, mutex `lock`/`unlock`, and channel `send`/`receive`. When two threads access the same value, at least one writes, and nothing orders them, the program stops with exit status 66:

```text
flywheel: data race on global variable 'counter': a read by thread 2 conflicts with an earlier write by thread 1; nothing (a mutex, a channel, or join) orders them
```

The detector reports races that happen in the run being checked, without false positives from these synchronizations. It slows programs down and is meant for testing. Without `--race`, collection operations are still atomic and memory-safe; see [concurrency](concurrency.md#shared-state).

## Hot reload

`flywheel --hot game.fw` runs a program that switches to new code while it runs. Edit a function in the program's source files, save, and the next call of `hot.reload()` (from `import hot`) after the recompile finishes makes every later call of that function run the new code. [Aperture](https://github.com/pmorphia/aperture) calls it at the start of every frame, so a game picks up a change within a frame of the recompile.

```flywheel
import hot
while running do
    hot.reload()      # a safe point: nothing half-done
    update()
end
```

What changes and what stays:

- **Functions and methods** of the program's own source files (the entry file and the local files it imports; not packages from `.flywheel-modules` or the built-in library) take the new code, including function values taken before the change. A function running at the moment of the switch finishes in the old code.
- **State stays:** module variables, objects, and everything on the stack carry on with their values. Top-level statements are not run again, so a changed initial value of a module variable does not apply until the next start. A `const` that another file uses keeps its old value there.
- **A change that would not fit the running program** is reported and skipped, and the program keeps running the old code: adding, removing, or reordering fields, classes, or enum members; changing a function's parameters or result; changing imports. Restart for those. A compile error is reported the same way, and the next save tries again.

`hot.reload()` returns `true` when it switched to new code; `hot.enabled()` is whether this run reloads at all. Without `--hot`, and in built executables, both return `false` and cost nothing. The source files are checked at most four times a second, and recompiling runs in the background (the whole program is compiled again, but only the changed files' functions are linked in).

Hot reload works with the in-process JIT that `flywheel FILE` uses; where that is unavailable, `--hot` says so and runs without reloading.

## Pages: desktop and serve

`return` outside functions ends the program. When running and with `--build`, it takes an optional integer exit status (`return 2`; a bare `return` is status 0). Pending `finally` blocks run first. Imported modules cannot return at top level.

`flywheel --desktop file.fw` and `flywheel --serve file.fw` run a program that returns an `element` or `fragment` at top level:

```flywheel
import html.*

string name = "Ann"
return <html>
    <head><title>My App</title></head>
    <body><h1>Hello, {name}</h1></body>
</html>
```

- `--desktop` shows the returned markup in a `desktop.window` (960×640) titled by the page's `<title>`, or `Flywheel` without one, and exits with status 0 when the window closes. Event handlers in the markup work as in [desktop windows](desktop.md#events-and-live-updates). The [desktop backend](desktop.md#build-and-run) must be built.
- `--serve` answers `GET /` with the rendered markup, prints `Serving at http://127.0.0.1:8000/`, and serves until interrupted. Other paths answer 404, and Flywheel event handlers in the markup do not run in the browser. `--port N` picks the port (`0` chooses a free one) and `--host H` the address to listen on (default `127.0.0.1`).

- Both flags at once (`flywheel -ds file.fw`) show the window and serve the page until the window closes.

They accept the options of running and pass program arguments to the program. A top-level `return` of an integer still exits with that status, so a program can stop before showing a page. A program that ends without returning markup is an error: at compile time if it has no such `return`, otherwise at run time. Running without a page flag and `--build` reject a top-level return of markup; `--check` and the language server accept it.

## Return values: export and debug

`flywheel --export file.fw output [arguments...]` runs a program and writes its top-level return value to `output`. Unlike a plain run, any value may be returned. The output file is `-o FILE` or the first argument after the source. Strings are written as they are, and markup as its HTML; every other value is written as JSON (numbers, bools, arrays, maps, class instances, `Result`, `json.value`; see `json.encode` in the [library reference](../stdlib/README.md#json)). Arguments after the output file (or after `--`) are passed to the program. A program that returns nothing is an error, and a program that fails exits with its status without writing the file.

```sh
flywheel --export report.fw report.html
flywheel --export totals.fw totals.json 2026 november
```

`flywheel --debug file.fw` runs a program and then prints its return value, type, and run time (excluding compilation) on one line to standard error:

```text
$ flywheel --debug totals.fw -- 2026
[debug] returned map<string,int> {"days":30,"total":412} in 1.84 ms
$ flywheel --debug -x 'throw "Oops" with "bad"'
Flywheel runtime error: Oops: bad
  at <source>:1:1 in <module>
    1 | throw "Oops" with "bad"
      | ^^^^^^^^^^^^^^^^^^^^^^^
[debug] no return value, exit status 1 in 1.62 ms
```

Values longer than 120 characters are shortened. Both accept the options of running.

The [`flywheel` module](../stdlib/README.md#flywheel) does the same from inside a program: `flywheel.run("other.fw")` runs another file and returns its top-level return value instead of exiting.

## Jars

`flywheel --jar app.fw` (`-j`) writes `app.jar` in the working directory (`-o FILE` names another place), which runs with `java -jar app.jar`, program arguments after it. There are two kinds of jar:

| | `flywheel -j app.fw` | `flywheel -jn app.fw` (`--native`) |
|---|---|---|
| contains | Java bytecode | native code, and a small Java class that loads it |
| runs on | any system with Java 17 or later | the operating system and processor it was built on, with Java 17 or later |
| language | all of it | all of it |
| library | all but `desktop`, `sqlite`, `ffi`, and imports of C, C++, Rust, and Zig | all of it |

Both behave like the executable `--build` writes: the same output, errors, tracebacks, exit status, and checked arithmetic. What a portable jar cannot do is a compile error that suggests `--native`.

```flywheel
import java java.util.ArrayList

var names = ArrayList()
names.add("Ada")
names.add("Grace")
for i in 0..<names.size() do
    print "{i + 1}. {names.get(i)}"
end
```

`--check` (`-jc`) only reports errors. With `--serve` (`-js`, and `--port` and `--host`) the jar serves the page the program returns, and with `--desktop --native` (`-djn`) it shows it in a window. `--test` (`-jt`) makes a jar that runs the file's tests first. Optimization levels and `-g` apply to native jars; the JVM optimizes the others while they run. `--race`, `--coverage`, and `--hot` do not work with `--jar`. `__file__` and `__dir__` are the jar's, as they are the executable's with `--build`.

`examples/jar/hello.fw` is a complete example. Building a jar needs no Java, except for programs that import Java classes; Flywheel itself must have been built with a JDK (17 or later) present.

### Settings

`jar.cw`, in the source file's directory, is a [Cogwheel](../stdlib/README.md) file whose `Jar` section describes the jar. Every entry, and the file, may be left out:

```markdown
# Jar

> id = hello

> name = Hello

> version = 1.0.0
```

| Entry | Meaning | Default |
|---|---|---|
| `id` | 1 to 64 of `a-z`, `0-9`, `-` and `_`, starting with a letter | the source file's name |
| `name`, `description` | written to the jar's manifest | the id; none |
| `version` | the jar's version | `0.1.0` |
| `class` | the Java class the program becomes | `<id>.Main` |
| `classpath` | jars and directories, separated by commas and relative to `jar.cw`, in which `import java` also looks for classes, and which the jar looks for at the same place relative to itself | only the JDK |

### Java classes

`import java java.lang.Math` (or `import java java.util.ArrayList as List`) names a Java class, like the other [native imports](modules.md#native-imports-c-c-rust-and-zig). `List()` constructs an object, `Math.max(1, 2)` calls a static method, `list.add("x")` calls a method of an object, and `Integer.MAX_VALUE` and `point.x` read public fields. The class is also a type (`function show(List items)`, `List[]`, `List?`), and belongs to the module that imports it, so other modules reach it as `shapes.List`.

Arguments pick the overload that needs the least conversion. An `int` (64 bits) fits `long`, `int` (checked: `ArithmeticException` when it is too large), `double`, and `float`; a `double` also fits `float`; numbers, bools, and chars are boxed for parameters that take objects; objects fit the classes and interfaces they extend. Flywheel's arrays, maps, and instances do not fit Java parameters. Results become `int`, `float`, `double`, `bool`, `char`, `string`, or the Java class. A Java array can only be passed on to other Java methods.

`x is Integer` tests an object's class, `x as Integer` converts it (a `ClassCastException` when it is something else), and `x as Integer?` gives `null` instead. `==` calls `equals`, and `string(x)` and `print` call `toString`. A method that may return `null` can be given a type that says so: `string? home = System.getenv("HOME")`. A Java exception is an error with the name of its class: `catch "NumberFormatException" e`.

Building needs a JDK when a program imports Java classes: `javap`, from `JAVA_HOME` or `PATH`, describes them. Programs with `import java` compile only with `--jar`.

### Calling a program from Java

The functions of a portable jar's program are public static methods of its class, when their parameters and results are `int` (`long` in Java), `float`, `double`, `bool`, `string`, or Java classes. Functions of other modules are named `module$function`. With the jar on the class path:

```java
hello.Main.start(new String[0]);              // runs the top-level statements
String text = hello.Main.greeting("Java", 2); // calls functions
```

An error that a function does not catch becomes a `FlywheelError`, a `RuntimeException`. After `start` returns, global variables keep their values and spawned tasks go on running. Several Java threads may call the program at once; they share its data as spawned tasks do.

## Source code and URLs

`-x CODE` (or `--source CODE`) runs code given on the command line instead of a file, with every mode that takes a source file. Imports resolve from the working directory, and diagnostics name the code `<source>`:

```sh
flywheel -x 'print 6 * 7'
flywheel --debug -x 'import math
return math.sqrt(2.0)'
flywheel --export -x 'import html.*
return <p>generated</p>' page.html
```

The source file may also be a URL: `https://`, `http://`, `ftp://`, `ftps://`, and `sftp://` are downloaded with `curl`; `ssh://[user@]host[:port]/path` and `scp://` read the file with `ssh` (a path starting `/~/` is relative to the remote home directory); `file://` names a local file. `ws://` and `wss://` are rejected: a WebSocket is a stream of messages, not a file. Modules that a program fetched by URL imports are fetched from beside it (`import helpers` in `https://example.com/app/main.fw` loads `https://example.com/app/helpers.fw`), except names of library and native modules and installed packages, which resolve as usual.

```sh
flywheel https://example.com/tools/hello.fw
flywheel --build ssh://me@server/~/projects/app/main.fw -o app
```

Downloads run on every compile. Only run code from sources you trust: a program fetched by URL runs with your permissions, like a local one.

## Interactive sessions

`flywheel --repl` reads statements, expressions, and declarations. An expression on its own is printed. Multi-line input (such as a function) continues until the block is complete. Each input is added to a session program that is compiled and run again from the start; only output produced by the new input is shown, and inputs that fail are dropped. Because earlier statements run again, side effects such as writing files or reading input repeat. `:show` lists the session, `:reset` clears it, and `:quit` ends it.

```text
fw> var x = 4
fw> function sq(int n) returns int
...     return n * n
... end
fw> sq(x)
16
```

## Documentation

`flywheel --doc module.fw [-o module.html]` writes an HTML page for a module. The first comment block of the file describes the module; the `#` comment lines directly above a public function, class, interface, enum, constant, field, or method document it. Private declarations are left out. In comments, blank comment lines separate paragraphs, `` `code` `` marks code, and lines between ```` ``` ```` fences are shown as code blocks.

```flywheel
# Inventory helpers.

# Total of all counts.
function total(int[] counts) returns int
    return counts.reduce(0, function(int a, int b) => a + b)
end
```

## Packages

Packages are managed by [Pulley](../../pulley/README.md) (`pulley`, also `ppm`), a separate tool; the `flywheel` command only compiles, runs, and tests. Pulley reads a project's `pulley.toml`, resolves versions from Distrobase registries (`wednesware.org` by default) through Hydrogen, records them in `pulley.lock`, and installs the packages where the compiler looks for them. It installs Flywheel packages only (those with a `pulley.toml`) and refuses other distributions on a registry:

```sh
pulley new app && cd app
# in pulley.toml: [dependencies] shapes = "wednesware.shapes=^1.2"
pulley pull                         # installs it into .flywheel-modules
flywheel app.fw                     # `import shapes` finds .flywheel-modules/shapes
pulley pull driveshaft              # polymorphia.driveshaft, for every program of this installation
pulley pull driveshaft -b           # only its command
```

`pulley pull NAME` never changes a `pulley.toml`. A name without an author is a polymorphia package.

`pulley new NAME` starts a project, and `pulley new NAME --game` a game: [Aperture](https://github.com/pmorphia/aperture) as a dependency, a small playable game loop, an `assets/` directory, and a `start` script (`pulley pull && pulley run start`).

The compiler resolves `import name` (after local `.fw`/`.fly` files) in:

1. every `.flywheel-modules` directory at or above the importing file, nearest first (a nested project that installs only some packages still sees the enclosing project's, and the nearest directory wins a name), then
2. the installation-wide `modules` directory (where `pulley pull NAME` links libraries): `<install>/modules`, where `<install>` holds `bin/flywheel` (or is the executable's directory when it is not in `bin`), or `$FLYWHEEL_HOME/modules` when `FLYWHEEL_HOME` is set;

and then library and native modules. In a modules directory, a package is a directory named by its import name, or a `name.link` file containing the path of the package directory (Pulley uses these for path dependencies). `import name` loads the package's main module (`main` in its `pulley.toml`, else `name.fw`, `main.fw`, or `lib.fw`); `import name.part` loads `part.fw` in the package. Packages see each other by import name, because one project's packages share one directory; a package that ships its own `.flywheel-modules` resolves from it first. A module that is not found is reported with the directories that were searched.

## Editor integration

`flywheel --lsp` is a Language Server Protocol server over standard input and output. It provides:

- diagnostics on open, change, and save, checking unsaved buffers (including unsaved imported modules that are open in the editor) with the full compiler front end;
- hover: the declaration's source line and its documentation comment;
- go to definition and find references for locals, parameters, functions, classes, fields, methods, enum members, and names in imported local modules, packages, and library modules (including names inside string interpolations);
- rename across open documents and the declaring file;
- completion that follows the context: locals, parameters, globals, wildcard-imported names, keywords, and built-ins; module members after `module.`; fields and methods after `this.` and after a variable whose type its declaration shows (`Point p`, `var p = geo.Point(1)`, strings, arrays, maps, `desktop.window`); module names, local files, folders, and packages after `import`; files and folders inside path strings (`fs.read("data/`); tags and components after `<` (qualified `<html.h1>` after `import html`) and the open element after `</`; modules that are not imported yet, which add their `import` line when chosen; and whole-line templates such as `__page__` (an HTML page), `__window__` (a desktop window, adding `import desktop`), `__server__`, `__main__`, `__class__`, `__test__`, `__cli__`, `__try__`, `__for__`, and `__match__`;
- `flywheel/bareCalls`, the calls written without parentheses (`print 1, 2`), which editors can show with ghost parentheses;
- document symbols (the outline); and
- whole-document formatting with the formatter above.

Diagnostics wait until typing pauses for a quarter of a second, so completion and hover answer at once. Navigation uses a syntactic index of each file, so it works while a file has type errors, and while a line is half written (lines that do not parse are left out, and the last version that parsed fills in); `obj.member` resolves through the classes that declare a member of that name. The compiler reports the first error it finds, so the server publishes one diagnostic at a time.

The [VS Code extension](https://github.com/pmorphia/vscode-flywheel) starts the server for `.fw` and `.fly` files; its `flywheel.path` setting names the compiler. Other editors can start `flywheel --lsp` from a generic LSP client.
