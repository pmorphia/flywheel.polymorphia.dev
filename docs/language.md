# Implemented grammar decisions

This document records implemented provisional choices and current restrictions. Classes, inheritance, interfaces, enums, pattern matching, generics, optional values, and characters are described in [types](types.md).

## Precedence (lowest to highest)

| Level | Operators | Associativity |
|---|---|---|
| 0 | `x if c else y` | right; only the chosen branch is evaluated |
| 1 | `or` | left, short circuit |
| 2 | `and` | left, short circuit |
| unary | `not` | takes comparison/equality expression, binds above `and` |
| 3 | `== !=` | chained |
| 4 | `< <= > >= in is` | chained (`in` and `is` do not chain); strings order by code point |
| 5 | `:` | left; a [slice](collections.md#slices) of integers, or a class's `operator :` |
| 6 | `otherwise` | left; the right side is evaluated only when needed |
| 7 | `.. ..<` | left; integer endpoints, or a class's `operator ..` (`..` only) |
| 8 | `+ -` | left |
| 9 | `* / // %` | left |
| 10 | `as` | postfix checked cast |
| unary | `+ -` | right |
| 11 | `**` | right; binds tighter than a unary sign on its left (`-2 ** 2` is `-4`) |
| postfix | calls, indexing, member access | left |

`x if condition else y` is the conditional expression: `print "big" if n > 3 else "small"`. The condition must be `bool`. Its type is the expected type, or else the branches' common type: the wider of two numeric types, a shared base class, or a nullable type when one branch is `null` (`name if found else null` is `string?`). The `else` is required. Inside a `case` pattern, `if` starts the guard, so a conditional there needs parentheses.

Comparisons chain: `a < b <= c` means `a < b and b <= c`, evaluating `b` once and stopping at the first false comparison. Equality operators chain among themselves (`a == b == c`); mixing levels does not chain, so `a == b < c` is `a == (b < c)`. Assignment is a statement. No implicit truthiness is allowed. Arithmetic evaluation is left to right.

`a ** b` is a power. With two integers the result is an `int`, checked for overflow like every integer operation (`NumericError`), and the exponent must be 0 or more (`ValueError` otherwise; write `double(2) ** -1`). Any floating operand gives a `double`. `:` binds loosely, so `lo otherwise 0 : n - 1` is `(lo otherwise 0):(n - 1)`; inside a map literal's key, and inside the parts of a subscript slice, `:` ends the expression instead (`{a: b}` is a map entry), and parentheses make a slice there: `{(1:3): "x"}`.

Integer `/` produces binary64, explicitly rounding operands as part of division; floating `/` preserves the common floating type. `//` is integer division for any numeric operands and always returns `int`: integers divide exactly, and floating operands divide and truncate toward zero (`7.5 // 2.0` is `3`, `-7.9 // 2` is `-3`), matching `%`, which follows the dividend's sign. `//=` is the compound form. Division by zero (including floating `//` by zero) and signed minimum divided/remaindered by -1 trap. Integer overflow is checked at all optimization levels.

Implicit conversions permit only lossless type-wide widening. A constant integer initializer fitting its destination integer type is also permitted, and a whole-number constant is accepted where a `float` or `double` is expected when that type holds it exactly: `double x = 1`, `move(10, -20)`, `x * 2`, `[1, 2.5]`. A constant is a literal, a negated literal, or `+`, `-`, `*` of constants (`100 + 28`). Reading an `int` variable still cannot implicitly convert it to `double`; write `double(n)`. Explicit numeric casts check range, truncate fractional real-to-integer values toward zero, and may round representable integer-to-real values. Narrow real casts reject out-of-range values. Integer literals above the signed 64-bit maximum (up to 18446744073709551615) have type `u64`.

## Lines and tokens

Newlines terminate statements except inside parentheses/brackets/braces or a markup token. A line also continues onto the next one when it ends with a backslash, a binary operator, a comma, `=`, or `=>`:

```flywheel
int first = 1
int second = 2
var total = first +
    second +
    3
var other = first \
    + second
```

Semicolons separate statements at the top grouping level. UTF-8 source is validated and strings are UTF-8. Identifiers may contain non-ASCII letters; see [characters and strings](types.md#characters-and-strings). String `length` and `len` count characters (Unicode scalar values), not bytes. `'x'` is a `char` literal; `{name}` inside a string interpolates, but a `{` followed by whitespace is a literal brace, as is a `}` with whitespace on either side, so `"{ name }"` is the text `{ name }` and CSS or JavaScript such as `"p { color: {c}; }"` reads naturally (the `{c}` still interpolates). The same rule applies to markup text. Write `{{` / `}}` for a literal brace with no space beside it, as in compact JSON.

A number directly followed by an identifier, with no space between them, is a quantity literal: `100m`, `15time.s` (see [units](units.md)). An exponent needs digits (`1e5`, `2E-3`), so `5eV` is a quantity. `public`, `private`, `protected`, `static`, `readonly`, `constructor`, and `destructor` (in declarations, see [classes](types.md#classes-and-constructors)), `spawn` (before a call, see [concurrency](concurrency.md#spawn)), `when`, `reactive`, `computed` ([reactive variables](reactive.md)), `run` (after a condition or `else`, [one-call bodies](#collections-and-control-flow)), `error` (at the top level, [error types](errors.md#declaring-error-types)), `docs` (after an error type), `with` (after `throw`), and `unitns`, `unit`, `unitconv` (at the top level) are soft keywords, read in any case as well. They keep their meaning only in those positions and remain usable as names elsewhere.

## Keywords in any case

Keywords can be written in any case: `If x == 5 Do` ... `END` is `if x == 5 do` ... `end`. Names are case-sensitive, functions such as `print` and types such as `int` included.

A program can still have names that differ from a keyword only in case, such as `class Match` or `const int END = 3`. A capitalized spelling that a file uses where only a name can stand (declared, imported, assigned, or as a type after `returns`, `extends`, or `as`) is a name everywhere in that file, and the other spellings stay keywords. After a `.` a capitalized word is always a member: `Key.End`.

## Calls and construction

`f(a,b)` is canonical. Outermost statement/declaration/assignment calls can omit parentheses, including markup arguments such as `print <h1>Hello</h1>` and `var tree = identity <p>Hello</p>`. Nested calls must be parenthesized. Known named functions and `print` accept signed outer arguments such as `print -7`; ambiguous member/function-valued calls with unary signs should use parentheses. A spaced `(` group followed by a binary operator, or by `.` or `[` written against it, begins the outer argument rather than an argument list: `print (1+2)*3` prints `9` and `time.sleep (delay in s).value` sleeps for `(delay in s).value`, while `print(1+2)*3` multiplies the call's result. Bare function names and member callable statements invoke zero-argument functions. `print a, b, c` prints its values separated by spaces.

A bare class name is a class reference; a call constructs. Both `var window = desktop.window "my-window"` and `var window = desktop.window("my-window")` create a window, `desktop.window()` creates one with defaults, and `var Window = desktop.window` stores the class itself, which can later be called (`Window()`, `Window "title"`). This applies equally to user classes and through module aliases. See [classes and constructors](types.md#classes-and-constructors).

Arguments in parentheses can be passed by name, after the positional ones: `greet("Ann", mark="?")`, `vector3(x=1, z=3)`, `Window("main", height=100)`. A name picks the parameter (or, for a generated constructor, the field) it belongs to; parameters left out use their defaults, even before a later named one. Naming an unknown parameter, naming one twice, a positional argument after a named one, and leaving out a parameter without a default are compile errors. Named arguments work with functions, methods, constructors (generated and `constructor`), struct construction, and generic functions; function values and native library functions take positional arguments only.

```flywheel
function greet(string name, string greeting = "Hello", string mark = "!") returns string
    return "{greeting}, {name}{mark}"
end
print greet("Ann", mark="?")              # Hello, Ann?
print greet(greeting="Hi", name="Bo")     # Hi, Bo!
```

Generated class constructors follow field order, accept defaults, and require all missing non-default fields. Classes can declare a `constructor` instead. Defaults resolve against module scope. Explicit return types support recursion; recursive inferred returns require an annotation. Non-void functions require returns on all paths; infinite-loop return analysis is conservative.

## Functions, lambdas, and methods

Function types are written `function(int, string) returns bool`; `function() returns void` takes nothing. They work for parameters, returns, fields, locals, and collection elements. A suffix after a function type belongs to its return type, so `function() returns int[]` returns an array; parentheses group a function type to apply the suffix to the function itself: `(function(int) returns int)[]` is an array of functions (also written `array<function(int) returns int>`), and `(function() returns int)?` is a nullable function. A named top-level function converts to a matching function type; mismatched signatures are diagnosed. Lambdas have an expression form, `function(int x) => x * 2` (result type inferred), and a block form ending in `end`, optionally with `returns T`. Lambda parameters must be typed and cannot have defaults; block bodies with a non-void result must return on all paths.

Methods are first-class: `obj.method` (and `this.method` inside a class) is a closure bound to that receiver, with the method's function type, and dispatches like a call. Class references convert to constructor functions.

```flywheel
class Counter
    int value = 0
    function add(int n) returns int
        this.value += n
        return this.value
    end
end
var counter = Counter()
var add = counter.add
print [1, 2, 3].map(counter.add)
```

Lambdas capture enclosing locals and parameters. A variable that some lambda captures and that is assigned anywhere (inside or outside a lambda) is stored in a shared heap cell, so every closure and the declaring scope see the same, current value:

```flywheel
function counter() returns function() returns int
    int count = 0
    return function() returns int
        count += 1
        return count
    end
end
```

Variables that are captured but never assigned are copied into the closure, which is cheaper. Each `for` iteration has a fresh binding, so closures created in a loop see their own iteration's value. Captured references share identity. Closures are called like functions, `f(x)` or `f.call(x)`, including field closures such as `button.on_click()`. Arrays provide `map`, `filter`, `reduce(initial, f)`, `any`, `all`, `each`, and `sort(less)`.

Zero-argument function and method declarations may omit `()`: `function main returns void`, `function answer returns int`, or `function inferred` followed by its body. Parameters may also be written without parentheses, as constructors allow: `function add int x, int y, int z returns int` declares the same function as `function add(int x, int y, int z) returns int` (the parenthesized form usually reads better when there are several).

## Decorators

A decorator is written before `function` or `class` on the same line. A function decorator replaces the function with the decorator's result: `memoize function fib(int n) returns int` declares `fib` as the value of `memoize(fib)`. Several decorators apply nearest first, so `logged memoize function f` is `logged(memoize(f))`, and a decorator may be any expression, including a call that returns one (`retry(3) function fetch(string url) returns string`).

```flywheel
function twice(function(int) returns int f) returns function(int) returns int
    return function(int x) => f(f(x))
end
twice function inc(int x) returns int
    return x + 1
end
print inc(5)   # 7
```

The decorated name is a constant initialized where the declaration stands, so it is used after its declaration, like a variable; calls inside the function body (recursion) go through the decorated value. Generic functions and methods cannot be decorated.

A class decorator is called with the [class reference](types.md#classes-and-constructors) where the class is declared, for registration and similar effects; its result is discarded and the name keeps naming the class:

```flywheel
string[] plugins = []
function register(function() returns Plugin make)
    plugins.push(make().name)
end
register class Plugin
    string name = "default"
end
print plugins   # ["default"]
```

## Format specs

An interpolation can end with `:` and a format spec, as in Python: `"{price:.2f}"`, `"{n:>8}"`, `"{count:,}"`. The spec is `[[fill]align][sign][#][0][width][,|_][.precision][type]`:

| Part | Meaning |
|---|---|
| align | `<` left, `>` right, `^` center, `=` pad after the sign; the optional fill before it is any character (`{x:*^9}`) |
| sign | `+` always, `-` only for negatives (default), space for a leading space on positives |
| `#` | `0x`/`0o`/`0b` prefixes for `x`, `o`, `b` |
| `0` | pad numbers with zeros after the sign (`{n:05}` is `00042`) |
| width | minimum width in characters |
| `,` or `_` | group thousands (`_` groups hexadecimal and binary digits by four) |
| `.precision` | digits after the point for `f`, `e`, `%`; significant digits for `g` or no type; maximum characters for text |
| type | `d` integer, `f` fixed, `e` exponent, `g` general, `%` percent, `x`/`X` hex, `o` octal, `b` binary, `c` character, `s` text |

Integers accept the floating types too (`{n:.2f}`), and floats accept the integer types when they hold a whole number. Other values are formatted as text first, so width, alignment, and precision apply to anything. An invalid spec raises `ValueError`. A `:` inside brackets, braces, or quotes does not start a spec, so `{m["a:b"]}` and `{ {"k": 1} }` are unaffected.

```flywheel
var price = 1234.5
print "{price:,.2f} | {42:>6} | {0.256:.1%} | {255:#x} | {"ok":*^6}"
# 1,234.50 |     42 | 25.6% | 0xff | **ok**
```

## Cleanup with defer

`defer statement` runs the statement when the enclosing block ends, however it ends: normally, by `return`, `break`, or `continue`, or by an error. Several `defer`s in one block run in reverse order. A deferred block is written `defer` ... `end`. `defer when` is a different statement: a [deferred `when`](reactive.md#deferred-when).

```flywheel
import io

function copy_first_line(string from, string to)
    var input = io.open(from)
    defer input.close()
    var output = io.open(to, "w")
    defer output.close()
    output.write(input.read_line() otherwise "")
end
```

The block is the enclosing `if`, loop, `try`, or function body, so a `defer` inside a loop runs at the end of each iteration. `defer` is not allowed at the top level of a file.

## Top-level return

`return` outside functions ends the program after running pending `finally` blocks. `return` alone exits with status 0 and `return n` with integer status `n`. Under `flywheel --desktop` and `flywheel --serve`, the main file returns an `element` or `fragment` to display; see [pages](tooling.md#pages-desktop-and-serve). `flywheel --export` and `flywheel --debug` (and the `flywheel` module) accept a top-level return of any value; see [return values](tooling.md#return-values-export-and-debug). Only the main file may return at top level, not imported modules.

## Built-in names

These names are available everywhere, with no import. They tell a program about itself and the implementation running it:

| Name | Type | Value |
|---|---|---|
| `__file__` | `string` | Absolute path of the source file the name is written in (an imported module gives its own path). `<source>` for `-x CODE`; URLs as given. In a `--build` executable, found when it runs: see below |
| `__dir__` | `string` | Directory of `__file__`; the working directory for `-x CODE` and URLs. In a `--build` executable, found when it runs: see below |
| `__line__` | `int` | Line the name is written on |
| `__args__` | `string[]` | The program's arguments, like `os.args()` |
| `__version__` | `string` | Version of the running implementation, without the pre-release tag: `"2.28"` |
| `__flywheel__` | `string` | Flywheel version the implementation follows. Same as `__version__` for the compiler. Flywheel Lite and flywheel.js have their own version numbers |
| `__impl__` | `string` | `"flywheel"` (the compiler), `"lite"` (Flywheel Lite), or `"js"` (flywheel.js) |
| `__os__` | `string` | `"linux"`, `"windows"`, `"macos"`, or `"unix"`; `"browser"` for flywheel.js in a browser |
| `__arch__` | `string` | `"x86_64"`, `"arm64"`, `"x86"`, `"arm"`, `"riscv64"`, or `"unknown"` |

```flywheel
import fs
var config = fs.join(__dir__, "config.toml")    # next to this source file, wherever it runs from
if __impl__ == "js" do
    print "running in flywheel.js {__version__}, following Flywheel {__flywheel__}"
end
print "{__file__}:{__line__}: {__args__.length} arguments on {__os__}/{__arch__}"
```

`__args__` is read when the program runs. In an executable written by `--build`, so are `__file__` and `__dir__`: they come from where the executable is when it starts, not where it was built, so a program can find files shipped next to it after it is moved or installed. The main file's `__file__` is the executable's own path and its `__dir__` is the executable's directory. An imported module below the main file's directory keeps its place relative to the executable: `lib/util.fw` gives `<executable dir>/lib/util.fw` and `<executable dir>/lib`. Other modules (packages, files outside the main file's directory), `-x CODE`, and URLs get the executable's directory as `__dir__`. When the program is only run (`flywheel file.fw`, `--run`), `__file__` and `__dir__` name the source files. The rest are constants fixed when the program is compiled; an executable keeps the version and platform it was built with. A jar (`--jar`) is treated like an executable, except that a portable one finds `__os__` and `__arch__` when it runs. These names come after the program's own names: a variable, function, or import called `__os__` hides the built-in one.

## Assignment

Assignment is a statement: `x = value`, and the compound forms `+=`, `-=`, `*=`, `/=`, `//=`, `%=`, and `**=`, where `x op= y` is `x = x op y` (using a class's operator method when it has one). The target may be a variable, a field (`player.score += 10`, `this.count -= 1`), an element (`counts[key] += 1`), or a field of a struct stored anywhere (`points[i].x *= 2`).

`x++` and `x--` add and subtract 1 (`x += 1`); `++x` and `--x` at the start of a statement do the same. They are statements, not expressions, so `print x++` is an error, and elsewhere `--` is two minus signs: `a--b` is `a - (-b)`.

`x .= member` is `x = x.member`: the member is read or called on the target and the result stored back. It reads well with methods that return a new value:

```flywheel
string name = "  danny  "
name .= trim()
name .= upper()
print name                   # DANNY
var position = vector2(0, 0)
position .= north(2)         # position = position.north(2)
var node = list.head
while node != null do
    node .= next             # walk a linked list
end
```

The target is evaluated again for the member (`a[f()] .= upper()` calls `f` twice); store it in a variable first when that matters.

## Collections and control flow

Arrays infer a homogeneous common type, or use the declared element type. Empty arrays require context. Heterogeneous literals infer tuples, with compile-time integer indices. Maps use `{key: value}` literals and sets `{a, b}`; `{}` is an empty map or set, depending on the expected type. See [collections](collections.md). Arrays use shared mutable identity and checked indices; `s[a..b]` and `s[a..<b]` slice strings and sequences, and `s[a:b]`, `s[a:]`, `s[:b]`, and `s[::-1]` slice them as in Python (see [slices](collections.md#slices)).

`unless condition` is `if not (condition)`, with the same forms: `unless c do` ... `else do` ... `end`, `unless c run f()`, and `else unless c` in a chain (`else if` works after an `unless` too). Its condition must be `bool`.

```flywheel
unless ready do
    print "not ready yet"
else do
    start()
end
unless tries > 5 run retry()
```

`{` ... `}` can stand in place of `do` ... `end`, on one line or several. Everything else that ends with `end` takes braces too, with the `{` after its header: `function`, `constructor`, `destructor`, `class`, `struct`, `interface`, `enum`, `elements`, `match`, `case`, `try`, `catch`, `finally`, `defer`, and block lambdas.

```flywheel
class Counter {
    int n = 0
    function next returns int { this.n += 1; return this.n }
}
if x == 5 { print x } else { print "other" }
if(x==5){print(x)}
```

A `}` ends its statement as `end` does: another statement after it needs a new line or `;`, while `else`, `catch`, `finally`, and `case` can follow directly or on a later line. No `end` follows a body in braces, so the two forms mix (`if a { f() } else do` ... `end`). Where a block is expected `{` always opens one; in expressions it is still a map or set.

`do`, `run`, and `{` can be on a line after the condition, with blank lines between, and the condition on a line after its keyword:

```flywheel
if
x == 5
do
    print x
end
```

An `else` with nothing after it on its line needs no `do`: the lines up to `end` are its body. If the first of them is an `if` or `unless`, it continues the chain, as `else if` does.

```flywheel
if x == 5 do
    print x
else
    print y
end
```

`if`, `unless`, `else`, `while`, `for`, and `when` also take a one-call body after `run` (a soft keyword, still usable as a name) in place of `do` ... `end`. The body is a single function call, with no `end`. Its parentheses are optional, as in any call statement: `run main_loop` calls `main_loop()`, `run game.tick` calls `game.tick()`, and `run greet "Ann"` calls `greet("Ann")`. Keyword statements, declarations, and assignments need the block form:

```flywheel
if x > 5 run greet("big")
else if x > 2 run greet("medium")
else run greet("small")
for item in items run print item
while queue.length > 0 run handle(queue.pop())
while running run main_loop
when score > 10 run celebrate()
```

An `else` after `if ... run` or `if ... { }`, on the same line or a later one, continues that `if`. The exception is an `else do` or `else if ... do` on a later line inside an `if ... do` that has no `else` yet: it belongs to the enclosing `if`. `if c do ... else run f()` ends the `if` without `end`.

`for` creates a fresh lexical binding and evaluates the iterable once. Arrays, tuples, strings (by character), maps (by key), sets, and classes with an iterator protocol are iterable. `for key, value in map` and `for index, item in array` bind two names.

## Markup

Markup supports named tags, self-closing tags, and fragments. Attribute values are written as in HTML: `class="card"`, `class='card'`, unquoted `class=card` (no spaces, quotes, `=`, `<`, `>`, backticks, or braces), or `{expression}`; quoted values may interpolate (`class="item {kind}"`). An attribute without a value, such as `<input disabled>`, is an empty string, or `true` for HTML boolean attributes (`disabled={flag}` sets one conditionally). HTML void elements (`br`, `hr`, `img`, `input`, `link`, `meta`, ...) need no `/>` or closing tag. Void tags of [element families](html-dom.md#element-families) and components whose template never uses `attr inner` may also leave out the closing tag inside an enclosing element, whose closing tag ends them, as in `<cogwheel.heading name="Main"><cogwheel.conf key="a" value="1"></cogwheel.heading>`; other elements written that way are an error. A component may contain itself as a child (`<Box><Box>x</Box></Box>`); only its own template may not use it. `</>` only closes a fragment. Indentation-only text containing a newline between children is discarded; other text whitespace is retained. HTML comments (`<!-- ... -->`) may appear among children; they are dropped at compile time, as `html.parse` drops them, and their contents are not interpolated. Text on both sides of a comment joins. Entities supported: `amp`, `lt`, `gt`, `quot`, `apos`, decimal numeric, and hexadecimal numeric. HTML names require `import html.*`, SVG names `import svg.*` (after a plain `import html` or `import svg`, write them qualified: `<html.h1>`, `<html.br>`, `<svg.circle />`; an alias works too, `import html as h` then `<h.p>`), and other tag sets can be declared as [element families](html-dom.md#element-families). `data-*` and `aria-*` attributes are accepted everywhere. Numeric attribute values render with their usual text. `on*` attributes take inline JavaScript text, or a Flywheel function that runs in [desktop windows](desktop.md).

Components specialize from supplied concrete attribute types and must use each referenced attribute consistently across uses. `style` defaults to empty string and `inner` to an empty fragment. Other referenced attributes are required. Attribute types are checked when a component is instantiated; components that are never used still have their tags, attribute names, and void-element children checked.

`void component` declares a component that is used like an HTML void element: `<Icon name="star">` needs no `/>` or closing tag, and the component takes no children. Its template cannot read `attr inner`, and children given to it are a compile error. `void` is a soft keyword here; elsewhere it keeps its meaning as a type.

```flywheel
import html.*
void component Icon = <i class="icon icon-{attr name}"></i>
component Rating = <p>{attr label}: <Icon name="star"> <Icon name="star"> <Icon name="star"></p>

print <Rating label="Score" />
print <Icon name="heart" />
```

Markup is delimited before declarations are parsed, so the open form `<Icon ...>` works in the module that declares the void component. A void component imported from another module (`<widgets.Icon />`, or `<Icon />` after `import widgets.*`) is written self-closing.

Imports resolve local `.fw` and `.fly` modules before native modules, supporting aliases, local wildcard exports, public/private declarations, and import-cycle diagnostics. See [module resolution](modules.md).

Elements and fragments format as escaped HTML in `print`, `string(value)`, and string interpolation. Explicit `html.render(tree)` remains available. Formatting returns an ordinary string; inserting that string into markup escapes it as text, while inserting an element directly preserves its node structure. An `element` binding accepts a fragment as a renderable sequence, and both expose `.render()`.

Typed exceptions, `finally`, and `Result<T,E>` are described in [error handling](errors.md). Explicit casts and nested collection formatting, homogeneous tuples, repetition and ranges are described in [value conversions](value-conversions.md). HTML tree querying and mutation are described in [HTML tools](html-dom.md). Markup tag resolution uses component/tag names independently of ordinary variables and functions, so `var div = <div />` remains valid.
