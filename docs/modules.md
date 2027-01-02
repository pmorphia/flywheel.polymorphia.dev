# Modules and visibility

A module is one source file. Both `.fw` and `.fly` are supported. Compile the application's entry file; imports are resolved, checked, and included in the native executable automatically.

```flywheel
import helpers
import helpers as utils
import widgets.*
import package.formatting as formatting
```

`import helpers` binds a namespace; use `helpers.add(2, 3)`, `helpers.counter`, or `helpers.Person("Danny")`. Module-qualified types work in declarations and signatures, for example `helpers.Person user = helpers.Person("Danny")`. Components can be qualified, such as `<widgets.Title>Hello</widgets.Title>`, or imported by wildcard.

Resolution searches the importing file's directory first, then the entry file's directory (a leading `.` or `@` names the directory instead; see [navigating directories](#navigating-directories)). Dots become directory separators (`package.formatting` means `package/formatting`). Within each directory, `.fw` is tried before `.fly`. Next come installed packages (see [packages](tooling.md#packages)): every `.flywheel-modules` directory at or above the importing file (nearest first), then the Flywheel installation's `modules` directory. `import shapes` loads the main module of the `shapes` package and `import shapes.geometry` its `geometry.fw`. Then library modules (`ansi`, `args`, `bench`, `bigint`, `cli`, `cogwheel`, `csv`, `decimal`, `log`, `markdown`, `url`, `websocket`, `xml`, and the others written in Flywheel and built into the compiler) and native modules. A local file takes precedence over a package or library module with the same name. Imports bind the last path segment unless an `as` alias is provided. Importing the same module under the same name twice is allowed and changes nothing; binding two different modules to one name is a `duplicate import` error.

Modules are identified by canonical file path and included once, even when imported through multiple aliases or dependencies. Initialization runs in dependency order, preserving source import order among dependencies. Import cycles are rejected with a diagnostic showing the path chain. Reading a module global through a function before its initializer completes raises `RuntimeError`, preventing access to an uninitialized reference. Independent modules have separate symbol namespaces. Imported names are resolved in their defining module; caller locals cannot change a function's or field's default expression bindings.

## Navigating directories

A leading dot starts an import at the importing file's own directory, and each further dot goes up one directory. `@` starts at the project root: the nearest directory at or above the entry file that holds a `pulley.toml`, or the entry file's directory when none does. Dots after the start are directories, as in every import:

```flywheel
# in src/game/play.fw
import .rules                  # src/game/rules.fw
import .ai.planner             # src/game/ai/planner.fw
import ..world                 # src/world.fw
import ...shared.util          # shared/util.fw
import @lib.ui.button          # <project root>/lib/ui/button.fw
import "@/lib/ui/theme.fw"     # a path from the project root
```

These imports look only where they say (no search of the entry directory, packages, or library modules), so a file's imports keep working wherever it is run from or imported by. Relative and `@` imports are bound to their last name, as other imports are.

A group imports several modules of one directory: `import ui.{button, slider as s, theme.*}` is `import ui.button`, `import ui.slider as s`, and `import ui.theme.*`. Groups work after a relative start too (`import ..{world, rules}`, `import @lib.{ui, audio}`) and may span lines.

A directory is a module when it holds its main module: `import ui` (or `import .ui`) loads `ui/ui.fw`, or else `ui/main.fw` or `ui/lib.fw` (or the `main` file a `pulley.toml` in `ui/` names, as for a package), and `import ui.button` still loads `ui/button.fw`. A file `ui.fw` next to the directory takes precedence, and a directory never takes the name of a native or library module, so a project's `web/` folder does not hide `import web`.

When a module is missing, the error names where it looked and suggests a close spelling from the files and directories there: `module '.helprs' not found (looked for src/game/helprs.fw, .fly, and a helprs/ directory module); did you mean '.helpers'?`.

## String, path, and URL imports

A module name can be written as a string: `import "helpers"` is `import helpers`, and `import "package.formatting"` is `import package.formatting`. A string is the way to import a module whose name is a keyword of the import statement, such as `import "c"`.

A string can also name a file or a URL. Relative paths start at the importing file's directory (then the entry file's directory); the extension may be left out. The module is bound to its file name, or to an `as` alias, which is required when the file name is not an identifier:

```flywheel
import "lib/strings.fw"                       # bound as strings
import "../shared/util" as util
import "https://example.com/fw/colors.fw"
import "https://example.com/fw/my-lib.fw" as mylib
```

URLs use the schemes of [source URLs](tooling.md#source-code-and-urls) (`https`, `http`, `ftp`, `ftps`, `sftp`, `ssh`, `scp`, `file`). A module loaded by URL imports its own relative files and sibling modules by URL as well.

## Native imports

`import` and the name of a language compile a source file of that language and expose its functions as a module:

| Import | Language | Files | Needs |
|---|---|---|---|
| `import c name` | C | `.c`, `.h` | the C++ compiler Flywheel was built with |
| `import cxx name` or `import++ name` | C++ | `.cpp`, `.cc`, `.cxx`, `.c++`, `.hpp`, `.hh`, `.hxx`, `.h` | the same |
| `import objc name` | [Objective-C](#objective-c) | `.m`; `.mm` (Objective-C++) | macOS: the same; Linux: GNUstep, or `clang` or `gcc` with Objective-C |
| `import rust name` | Rust | `.rs` | `rustc` |
| `import zig name` | Zig | `.zig` | `zig` 0.12 or newer |
| `import swift name` | [Swift](#swift) | `.swift` | `swiftc` |
| `import fortran name` | [Fortran](#fortran) | `.f90`, `.f95`, `.f03`, `.f08`, `.f18` | `gfortran` |
| `import go name` | [Go](#go) | `.go` | `go` 1.20 or newer, and a C compiler |
| `import js name` | [JavaScript](#javascript) | `.js`, `.mjs` | a program built with [`--web`](web.md) |
| `import java a.b.Name` | [Java](tooling.md#java-classes) | (a class, not a file) | a program built with `--jar` |

Tools are looked up on `PATH`. Objective-C, Swift, Fortran, and Go modules build on Linux and macOS, not on Windows.

```c
// geometry.c
double hypotenuse(double a, double b) { return sqrt(a * a + b * b); }
int clamp(int x, int lo, int hi) { return x < lo ? lo : x > hi ? hi : x; }
```

```rust
// fast.rs
pub fn fib(n: u64) -> u64 { if n < 2 { n } else { fib(n - 1) + fib(n - 2) } }
pub fn shout(s: &str) -> String { s.to_uppercase() }
```

```flywheel
import c geometry
import rust fast
import++ "vendor/text.hpp" as text

print geometry.hypotenuse(3.0, 4.0), fast.fib(30), fast.shout("hi")
```

A dotted name (`import c native.geometry`) searches `native/geometry` next to the importing file and in the entry directory, with the language's extensions in the order above. A string names a path or a URL, which is downloaded. A Flywheel module named like a language, such as `c` or `go`, is still imported with `import go`; `import "go"` works too.

Functions are exposed when their parameters and result use these types (the other languages' types are in their own sections below):

| Flywheel | C and C++ | Rust | Zig |
|---|---|---|---|
| `int` | `int`, `long`, `short`, `unsigned`, `size_t`, `int64_t`, ... | `i8`–`i128`, `u8`–`u128`, `isize`, `usize` | `i8`–`i64`, `u8`–`u64`, `isize`, `usize`, `c_int`, ... |
| `double` | `float`, `double` | `f32`, `f64` | `f16`, `f32`, `f64` |
| `bool` | `bool`, `_Bool` | `bool` | `bool` |
| `string` | `const char *`, `char *`; C++: `std::string`, `const std::string &`, `std::string_view` | `&str`, `String`, `&String` | `[]const u8`, `[:0]const u8`, `[*:0]const u8` |
| `int` (a handle) | any other pointer: `void *`, `Texture *`, `const float *`, `struct node **` | | |
| a struct (by value) | a struct defined in the source, as parameter or result (see below) | | |
| a function value | a function pointer: `void (*on_hit)(int, double)` or a `typedef` of one | | |
| result only: nothing | `void` | `()` | `void` |

In C and C++, a pointer crosses as an `int` holding its address (0 is the null pointer). Flywheel never looks behind it: a handle is something to keep and pass back, which is how native resources (windows, buffers, database connections) are used. Wrap it in a class to give it a type and a destructor:

```c
// audio.c
// flywheel: pkg sdl3
// flywheel(unix): link m
#include <SDL3/SDL.h>
typedef struct { SDL_AudioStream *stream; } Player;
Player *player_open(void) { ... }
void player_tone(Player *player, double frequency) { ... }
void player_close(Player *player) { ... }
```

```flywheel
import c audio

class Player
    private int handle = 0
    constructor
        this.handle = audio.player_open()
    end
    destructor
        audio.player_close(this.handle)
    end
    function tone(double frequency)
        audio.player_tone(this.handle, frequency)
    end
end
```

### Structs, arrays, and callbacks

A struct defined in the C or C++ source (`typedef struct { ... } Name;` or `struct Name { ... };`) whose fields are numbers, `bool`, pointers, fixed arrays of those, and other such structs becomes a Flywheel [struct](types.md#structs) of the module with the same memory layout: field types keep their size (`int` is `i32`, `float` is `float`, `uint8_t` is `u8`, a pointer is an `int` handle), and a fixed array `float m[16]` becomes the fields `m0` … `m15`. Functions take and return such structs by value:

```c
// phys.c
typedef struct { double x, y; } Vec2;
typedef struct { Vec2 position; Vec2 velocity; float mass; int32_t id; } Body;
typedef void (*HitFn)(int64_t body, double impulse);

Vec2 vec_add(Vec2 a, Vec2 b) { Vec2 r = {a.x + b.x, a.y + b.y}; return r; }
double sum(const double *values, size_t count) { ... }
void step(Body *bodies, int64_t count, double dt, HitFn hit) { ... hit(bodies[i].id, 1.5); ... }
```

```flywheel
import c phys

struct Point
    double x
    double y
end

var a = phys.vec_add(phys.Vec2(1, 2), Point(3, 4))   # a struct of the same layout also fits
double[] values = [1.5, 2.5, 3]
print phys.sum(values, values.length)                 # passes the address of the elements
phys.Body[] bodies = [phys.Body(phys.Vec2(0, 1), phys.Vec2(1, -2), float(1.5), i32(0))]
phys.step(bodies, bodies.length, 1.0 / 60, function(int body, double impulse)
    print "hit {body}"
end)
```

- **Structs of the same layout.** A Flywheel struct whose fields have the same types in the same order (names aside) can be passed where the module's struct is expected, so a game's own `Vec2` goes straight to a C function taking the C `Vec2`. Results are the module's struct type.
- **Arrays without copying.** A pointer parameter to numbers or structs (`const float *`, `Body *`, `void *`) also takes an array whose element type matches: `float[]` for `float *`, `i32[]` for `int *`, an array of a same-layout struct for `Body *`, any array of numbers or structs for `void *`. The function receives the address of the array's elements (arrays of numbers and structs are stored as one contiguous block) and may read and write them in place; pass the length separately. The address is valid during the call; C code must not keep it, because the array can move when it grows. An integer handle still works for these parameters.
- **Callbacks.** A function pointer parameter takes a Flywheel function value whose parameters are `int` (for C integers and pointers), `double`, or `bool`, and whose result is `int`, `double`, or nothing. Each distinct function value occupies one of 64 trampolines per function pointer type for the rest of the program, so pass a named function or a stored function value rather than a new lambda on every call (functions without captured variables share a trampoline whenever their code is the same). An error raised in the callback is reported when the C function returns. Callbacks must be called on the thread that called the C function, while that call is running: C libraries that call back from their own threads (audio callbacks, for example) are not supported yet.

Only types defined in the imported file itself are known (not those from its `#include`s): declare the structs and callback types a wrapper needs in the file, or write a small wrapper source that includes the library's header.

Comments in a C, C++, Objective-C, Swift, or Fortran source (`! flywheel:` in Fortran) name what it needs, so a native module (or a package that contains one) builds without any setup by its user:

| Directive | Effect |
|---|---|
| `// flywheel: link SDL3 m` | link these libraries (`-lSDL3 -lm`; `SDL3.lib` with MSVC) |
| `// flywheel: pkg sdl3 >= 3.2` | compile and link with a pkg-config package; a missing package is an error naming it |
| `// flywheel: cflags -DFAST -Ivendor` | extra compiler flags |
| `// flywheel: ldflags -L/opt/lib` | extra linker flags |

`// flywheel(linux): ...`, `(windows)`, `(macos)`, and `(unix)` apply on that platform only. When running a program, the libraries are linked into the module's shared library; `flywheel --build` links them into the executable.

### Objective-C

The C functions of a `.m` file are exposed, as in C. Classes, categories, and protocols stay inside the file: write a function for each thing the program does with them.

```objc
// speech.m
#import <Foundation/Foundation.h>
NSString *shout(NSString *text) { return [text uppercaseString]; }
NSMutableArray *list_new(void) { return [[NSMutableArray alloc] init]; }
void list_add(NSMutableArray *list, NSString *item) { [list addObject:item]; }
NSInteger list_count(NSMutableArray *list) { return [list count]; }
void list_free(NSMutableArray *list) { [list release]; }
```

- `NSString *` is a `string`, `NSInteger` and `NSUInteger` are `int`, `CGFloat` and `NSTimeInterval` are `double`, `BOOL` is `bool`, and the C types and structs work as in C. An `NSString *` result of `nil` is the empty string.
- `id` and pointers to objects are `int` handles. Files are compiled without ARC, so a function that returns an object the program keeps returns a retained one (`alloc`, `copy`, `retain`), and another releases it. With `// flywheel: cflags -fobjc-arc`, pass objects as `void *` and convert them with `__bridge_retained` and `__bridge_transfer`.
- Each call runs in its own autorelease pool. An `NSException` becomes a `NativeError` with its reason.
- macOS links Foundation; name other frameworks with `// flywheel(macos): ldflags -framework AppKit`. On Linux, Foundation comes from GNUstep (`gnustep-config` on `PATH`), whose headers may not compile as Objective-C++ (`.mm`).

### Swift

```swift
// shapes.swift
enum ShapeError: Error { case negative(Double) }
func area(_ radius: Double) throws -> Double {
    if radius < 0 { throw ShapeError.negative(radius) }
    return 3.14159 * radius * radius
}
func scale(_ values: UnsafeMutablePointer<Double>, count: Int, by factor: Double) {
    for i in 0..<count { values[i] *= factor }
}
```

- Top-level functions are exposed unless they are `private`, `fileprivate`, `async`, generic, or on `@MainActor`. Argument labels are left out: `shapes.scale(xs, xs.length, 2)`.
- `Int` and the sized integers are `int`, `Double`, `Float`, and `CGFloat` are `double`, `Bool` is `bool`, and `String` is `string`. `UnsafePointer<T>`, `UnsafeMutablePointer<T>` (of a number), and the raw pointers are handles that also take an [array](#structs-arrays-and-callbacks).
- An error thrown by a `throws` function becomes a `NativeError` with the error's description. Traps, such as an index out of range, end the program.
- `--build` links Swift's libraries into the executable on Linux. That adds about 9 MB, or about 70 when the source imports Foundation.

### Fortran

Procedures with `bind(C)` in free-form source are exposed, inside a module or on their own:

```fortran
! solver.f90
module solver
  use iso_c_binding
contains
  function total(n, x) bind(C) result(t)
    integer(c_int), value :: n
    real(c_double), intent(in) :: x(n)
    real(c_double) :: t
    t = sum(x)
  end function
  subroutine multiply(n, a, b, c) bind(C)
    integer(c_int), value :: n
    real(c_double), intent(in) :: a(n, n), b(n, n)
    real(c_double), intent(out) :: c(n, n)
    c = matmul(a, b)
  end subroutine
end module
```

```flywheel
import fortran solver

double[] a = [1, 2, 3, 4]          # the columns (1, 2) and (3, 4)
double[] c = [0, 0, 0, 0]
solver.multiply(2, a, a, c)
print solver.total(4, a), c
```

- `integer` and `real` of the kinds of `iso_c_binding` and `iso_fortran_env` (also through a name such as `wp => c_double`) are `int` and `double`, `logical(c_bool)` is `bool`, and `type(c_ptr), value` is a handle.
- **Scalars** with `value` or `intent(in)`, or without an intent, are passed as plain numbers. Fortran gets a copy, so changes to an argument without an intent are lost. An `intent(out)` or `intent(inout)` scalar takes an array of one element, which receives the value: `i32[] count = [0]`.
- **Arrays** are passed without copying, as in C, so the element types must match: `real(c_double)` takes a `double[]`, `integer(c_int)` an `i32[]`. Pass the size as an argument, as an assumed shape (`x(:)`) is not exposed. Fortran stores matrices **by column**: element `(i, j)` of an `n` by `m` matrix, counted from 1, is `a[(i - 1) + (j - 1) * n]`.
- `character(kind=c_char), intent(in) :: s(*)` takes a `string`, which ends with `c_null_char`; pass its length too if the procedure needs it. Functions cannot return strings.
- The names are those of the `function` and `subroutine` statements, as written there. `stop` and run-time errors end the program. A file with a main program cannot be imported.

### Go

```go
// words.go
package words

import ("errors"; "strings")

func Repeat(text string, n int) (string, error) {
	if n < 0 {
		return "", errors.New("negative count")
	}
	return strings.Repeat(text, n), nil
}
```

- Functions whose names begin with a capital letter are exposed; methods and generic functions are not. The package may have any name, `main` included.
- The integer types are `int`, `float32` and `float64` are `double`, and `bool` and `string` are themselves. A function returns nothing, one such value, an `error`, or a value and an `error`.
- An `error` that is not `nil` and a panic become `NativeError`s. A panic in another goroutine ends the program.
- The file is compiled on its own: it can import the standard library, but not other modules or files of its own package.
- Go brings its runtime and garbage collector, about 2 MB, once however many Go modules a program imports. Strings are copied both ways, so neither side sees the other's memory. Goroutines keep running between calls. Go modules do not work in programs built with `--jar`.

### JavaScript

`import js name` works in programs built for the browser with `--web`. Types come from JSDoc comments or a `.d.ts` file, and a function that returns a promise is waited for. See [JavaScript](web.md#javascript) on the page about the web.

### What is not exposed, and errors

Functions with other types (unions, bit fields, structs from included headers, classes, templates, generics), `main`, functions inside C++ namespaces and classes, and functions named like Flywheel keywords are not exposed; only the first of overloaded C++ functions is. Rust functions must be `pub` (or `pub(crate)`) and Zig functions `pub` or `export`; C `static` functions are exposed, since the module is compiled together with its source. Integers are converted from Flywheel's 64-bit `int` with the language's usual casts. Strings are UTF-8; string results are copied.

Failures become catchable `NativeError`s: C++ exceptions (with their `what()` message), Rust panics (with the panic message), Zig error-union results (`!T`, with the error name), Objective-C exceptions, Swift errors, Go errors and panics, and JavaScript exceptions and rejected promises. Crashes in native code (null pointers, aborts) end the program.

Each module is compiled once and cached in Flywheel's cache directory (`$XDG_CACHE_HOME/flywheel` or `~/.cache/flywheel`, `%LOCALAPPDATA%\flywheel` on Windows) and recompiled when its source changes. `flywheel --build` links the native code into the executable; `flywheel --check` only reads the sources.

## Extending a file from a class

`extend module.Class` at the top of a file constructs one instance of the class and makes its public fields, methods, and static members, inherited ones included, names of the file:

```flywheel
# entity.fw
class Entity
    var living = true
    function isLiving returns bool
        return self.living
    end
end
```

```flywheel
# main.fw
extend entity.Entity
print living          # true
print isLiving()      # true
living = false
print isLiving()      # false
```

The path is a module as `import` reads it, followed by the class name (`extend game.actors.Player`, `extend .entity.Entity`). It comes before the file's own declarations and statements; comments, imports, and other `extend` lines may stand around it. The class is constructed without arguments, so its constructor parameters and fields need defaults. Private and protected members, the constructor, destructor, and operators stay in the class. A name that the file already has is a compile error; a local variable or parameter hides an extended name. `extend` is a soft keyword: everywhere else it is an ordinary name.

Inside a method, `self` is the same as `this`, and a field may be declared as `var name = literal`, which takes the literal's type.

## Public and private declarations

Top-level declarations are **public by default**. `public` makes this explicit, and `private` hides a name from other modules:

```flywheel
private const string prefix = "Hello"

private function format(string name) returns string
    return "{prefix}, {name}!"
end

public function greet(string name) returns string
    return format(name)
end
```

These modifiers apply to top-level functions, classes, interfaces, enums, components, and variable/constant declarations. Inside a class, `private` marks a member visible only to that class's methods; see [member visibility](types.md#member-visibility-and-readonly-fields). Private names are available throughout their own module, including its exported functions and templates. Accessing a private name through an imported namespace is a compile error. Returning a value of a private class does not make the class name public or hide the value's existing fields.

`import helpers.*` imports that module's own public declarations. Private declarations and imported namespaces are not re-exported, unless a module re-exports one explicitly with `public import name.*`: its public names then also belong to the re-exporting module, through qualified access (`ap.Vec2`) and wildcard imports alike, and they are the same declarations (Aperture's `ap.Mat4` is `vecmath.mat4`; the capitalized `Mat4` of earlier versions still resolves). Collisions with another wildcard export, an import alias, or a local top-level declaration are compile errors. Exported `const` bindings remain immutable through qualified access. Mutable module globals retain shared identity across aliases.

Native libraries (`core`, `collections`, `compress`, `crypto`, `desktop`, `encoding`, `ffi`, `flywheel`, `fs`, `gc`, `html`, `io`, `json`, `math`, `net`, `os`, `regex`, `sqlite`, `svg`, `testing`, `thread`, `time`, `toml`, `uuid`, `web`, and `yaml`) and library modules written in Flywheel (`ansi`, `args`, `bench`, `bigint`, `cli`, `cogwheel`, `csv`, `decimal`, `log`, `markdown`, `random`, `url`, `vecmath`, `websocket`, and `xml`; the built-in `vector2`, `vector3`, `vector4`, and `slice` types come from one more, `_prelude`, which a program uses without importing it) support qualified imports and aliases; see the [library reference](../stdlib/README.md). Native wildcard imports apply to the tag sets `html.*` and `svg.*`; local modules support wildcard imports for all their public declarations. [Element families](html-dom.md#element-families) declared in a module are visible in that module and in modules that import it. Generic classes and functions can be used across modules with type arguments, such as `shapes.Box<int>`. Packages are installed by [Pulley](tooling.md#packages).

A local module named like a native library takes precedence, so a file `gc.fw` next to the entry file replaces `import gc`.

Run the multi-file example with:

```sh
build/flywheel examples/modules/main.fw
```
