# Classes, interfaces, enums, generics, and pattern matching

## Classes and constructors

A class declares fields and methods. Inside a method, `this` is the receiver: `this.name` reads a field, `this.name = value` assigns it, and `this.method(...)` calls another method (with dynamic dispatch, see below). `this` alone is the instance itself, as in `registry.push(this)`.

```flywheel
class Person
    string name
    int age = 0

    function greet() returns string
        return "Hello, {this.name}!"
    end
end

var ann = Person("Ann", 30)   # generated constructor: fields in declaration order
var bo = Person "Bo"          # outer call without parentheses; age uses its default
```

A bare class name is a **class reference**, not an instance: `var Make = Person` stores the class, and `Make("Cy")` or `Make "Cy"` constructs. Construction always needs a call: `Person()`, `Person(args)`, or the outer form `Person args`. The same rule applies to native classes such as `desktop.window`. A class-reference statement on its own line (`Person`) is rejected because it does nothing.

Class references convert to function types. A constructor's natural type takes the `constructor` parameters, or every field in order; trailing parameters with defaults may be left out of the target type:

```flywheel
function(string) returns Person make = Person   # age has a default
var makers = [Person, Person]                    # array<function(string, int) returns Person>
print makers[0]("Dee", 4)
```

### Constructors

Declaring a `constructor` replaces the generated constructor. Fields with defaults are set before it runs; it must then assign every field without a default. The parameter list is typed as for functions, and its parentheses are optional: `constructor`, `constructor()`, `constructor(int x, int y)`, and `constructor int x, int y` are all valid. `constructor` (like `destructor`) is a soft keyword, recognized only at the start of a class member.

```flywheel
class Temperature
    double celsius
    string label = "temperature"

    constructor(double fahrenheit)
        this.celsius = (fahrenheit - 32.0) * 5.0 / 9.0
    end
end
print Temperature(212.0).celsius   # 100
```

Definite initialization is checked conservatively at compile time. Required fields must be assigned by **top-level** statements of the constructor (or by a top-level `super.constructor(...)`, which covers the base class's fields) before it reads `this`, calls a method, or can return. Violations are compile errors such as `the constructor must assign required field 'x'` or `the constructor uses 'this' before assigning required field 'x'`. A constructor cannot return a value. `Class.from_json` builds instances field by field and does not run the constructor.

`function init` and `inst name` are older spellings that are now compile errors pointing at `constructor` and `this.name`.

### Destructors

A `destructor` runs when an instance is freed: when its last reference goes away, or when the cycle collector frees it. A class's own destructor runs first, then those of its base classes along the [linearization](#multiple-inheritance). An error raised in a destructor is reported on standard error and does not stop the program. Instances still alive when the program ends (such as those held by module globals) are destroyed as it exits.

```flywheel
class Connection
    string host
    destructor
        print "closing {this.host}"
    end
end
function ping()
    var c = Connection("db")
    print "ping {c.host}"
end
ping()           # ping db, then closing db
```

Destructors suit releasing outside resources; for cleanup at the end of a block, `defer` is more direct. A destructor takes no parameters and has no access modifier. In [Flywheel Lite](../lite/README.md) and flywheel.js destructors run when the collector frees an instance or at exit, not as soon as the last reference drops.

### Member visibility and readonly fields

Fields and methods are `public` by default. A `private` member is visible only in the methods of its own class (not in subclasses or other code), and a `protected` member also in the methods of its subclasses. A `readonly` field can be set by the generated constructor and by assignments in the constructor of its own class; any other assignment is a compile error. `public`, `private`, `protected`, `static`, and `readonly` are soft keywords: they modify a declaration that follows on the same line and are ordinary names elsewhere.

```flywheel
class Account
    readonly string id
    private int balance = 0
    function deposit(int amount)
        this.balance += amount
    end
    function total returns int
        return this.balance
    end
end
var a = Account("acct-1")
a.deposit(5)
print a.id, a.total()    # a.balance and a.id = "x" do not compile
```

`readonly` makes the field's binding immutable; a collection stored in it can still change unless it is [frozen](collections.md#frozen-collections).

### Static members

A `static` field belongs to the class rather than to its instances, and a `static` method has no receiver. Both are reached through the class: `Counter.made`, `Counter.create()`. A static field needs an initial value, which is computed where the class is declared; `static const` (or `static readonly`) makes it constant. Static members take access modifiers, and a static method may use the private members of its class.

```flywheel
class Counter
    static int made = 0
    private int count = 0
    constructor
        Counter.made += 1
    end
    static function starting_at(int n) returns Counter
        var c = Counter()
        c.count = n              # allowed: a static method of Counter
        return c
    end
end
Counter.starting_at(5)
print Counter.made               # 1
```

Statics of an imported module's class are reached the same way (`shapes.Circle.count`). `this` is not available in a static method.

### Operators and text

A class can define operators as methods named `operator` followed by the symbol:

| Method | Used by |
|---|---|
| `operator +(T other)`, `-`, `*`, `/`, `//`, `%` | `a + b`, ..., and compound assignment `a += b` |
| `operator -()` | unary `-a` |
| `operator ==(T other) returns bool` | `a == b`, and `a != b` as its negation |
| `operator <(T other) returns bool` | `a < b`; also `>`, `<=`, `>=` unless those are defined |
| `operator [](K key)` / `operator []=(K key, V value)` | `a[key]` and `a[key] = value`; a `slice` parameter receives `a[i:j]` (see [slices](collections.md#slices)) |
| `operator :(T other)` | `a:b` (otherwise a [slice](collections.md#slices) of two integers) |
| `operator ..(T other)` | `a..b` and `for x in a..b` (otherwise a range of two integers); `..<` stays integers only |
| `operator **(T other)` | `a ** b`, and `a **= b` |

```flywheel
class Money
    readonly int cents
    function operator +(Money other) returns Money
        return Money(this.cents + other.cents)
    end
    function operator <(Money other) returns bool
        return this.cents < other.cents
    end
    function to_string returns string
        return "${this.cents // 100}.{this.cents % 100:02}"
    end
end
print Money(150) + Money(275)    # $4.25
```

The left operand selects the method, so `money * 2` works with `operator *(int k)` but `2 * money` does not. A class without `operator ==` keeps identity comparison (or `equals`, when it defines one). `x in object` calls `object.contains(x)` when the class (or struct) declares one. `function to_string returns string` sets how `print`, `string(x)`, and interpolation show an instance.

## Structs

A `struct` is a value type: a few numbers that travel together, such as a point, a color, or a rectangle. Assigning a struct, passing it, or returning it copies it, and creating one allocates nothing: struct values live in registers and stack slots, so arithmetic on them costs what the same arithmetic on separate variables would.

```flywheel
struct Vec2
    double x = 0
    double y = 0

    function length() returns double
        return math.sqrt(this.x * this.x + this.y * this.y)
    end
    function operator +(Vec2 other) returns Vec2
        return Vec2(this.x + other.x, this.y + other.y)
    end
    function operator *(double k) returns Vec2
        return Vec2(this.x * k, this.y * k)
    end
    static function zero() returns Vec2
        return Vec2(0, 0)
    end
end

var a = Vec2(3, 4)
var b = a            # a copy
b.x = 10
print a.x, b.x                 # 3 10
print (a + b * 2).x, a == Vec2(3, 4), a
```

- **Fields** are numbers, [quantities](units.md) such as `float[time]` (stored inline as their amount and unit), `bool`, `char`, enums, and other structs (held inline). A struct cannot hold a string, a collection, or a class instance, and cannot contain itself; use a class for those. Fields are public and assignable.
- **Construction** takes the fields in order: `Vec2(3, 4)`. Trailing fields with defaults may be left out (`Vec2()`, `Vec2(5)`). Structs have no `constructor` or `destructor`; write a `static function` for other ways to build one.
- **Methods** receive a copy of the value, so a method cannot change its own fields (`this.x = 1` is a compile error); return a new value instead. Operators work as in classes, and `2 * v` also uses the struct's `operator *` (and `+`) when the number is on the left. Methods cannot be taken as function values; wrap the call in a lambda.
- **Changing a field** of a struct stored somewhere changes that copy in place, whatever holds it: `v.x = 1`, `body.position.y += 2`, `points[i].x = 0`, `box.low.x = 0`. A field of a temporary (`make().x = 1`) cannot be assigned.
- **Equality** (`==`, `!=`) compares field by field, unless the struct declares `operator ==`. `in`, `contains`, `index_of`, and `remove` on arrays of structs compare the same way.
- Structs print like classes (`Vec2(x=3, y=4)`, or their `to_string`), encode to JSON objects, and decode with `json.decode<Vec2>`.
- `Vec2?` is a nullable struct, and structs work as elements of arrays, tuples, and map values, as class fields, in closures, with generics, in `Result`, and across threads. They cannot be map keys or set elements, cannot be generic, and cannot extend or implement anything. `struct` is a soft keyword: it starts a declaration only as `struct Name` on its own line.

Assigning a class instance or a collection shares it instead; `deep_copy(value)` copies everything a value reaches in one call, for saving and restoring a whole state (see [deep copies](runtime.md#deep-copies)).

An array of structs (like an array of numbers) keeps its elements in one contiguous block: `particles[i]` and `particles[i] = p` read and write that block in place, with no allocation, so a loop over tens of thousands of structs runs at close to the speed of the same loop in C. The block is also what a [native function](modules.md#structs-arrays-and-callbacks) receives for a pointer parameter. Stored anywhere else (a map value, a class field, a closure), a struct is kept in a small heap object and copied out when read; local variables, parameters, and results never touch the heap.

## Built-in vectors

`vector2`, `vector3`, and `vector4` are structs that every program has without an import. Their components are `double`s, for positions and directions as well as grid cells, tiles, and voxels: y points up (north), x right (east), z forward, and w ana. Any integer converts into a component or a distance without a cast (`vector2(col, row)`, `v.x = n`, `v * n`, `v.up(steps)`), checked like an explicit cast. A program's own declaration or import of one of these names takes precedence.

They are written in four ways. The markup form is a void element (no closing tag); its values are numbers (`3`, `-1`, `1.5`, `.25`, `2e3`) or `{expression}`, given by name or in order, and components left out are 0:

```flywheel
var a = vector3(1, 2, 3)
var b = vector3(x=1, y=2, z=3)
var c = <vector3 x=1 y=2 z=3>
var d = <vector3 1 2 3>
int n = 4
var e = <vector2 {n} -1.5>                # or <vector2 x={n} y=-1.5>
print a == b and b == c and c == d, e     # true <vector2 x=4 y=-1.5>
```

`v.x`, `v.y`, `v.z`, and `v.w` are the components, assignable like any struct field (`v.x += 1`); `v[0]`, `v[1]`, ... read them by position (as `double`s). Methods return a new vector, each taking a distance that defaults to 1; `v .= up()` moves `v` itself:

| Type | Moves |
|---|---|
| `vector2` | `up()`/`north()`, `down()`/`south()`, `left()`/`west()`, `right()`/`east()`, `movex(n)`, `movey(n)` |
| `vector3` | those, and `forward()`, `backward()`, `movez(n)` |
| `vector4` | those, and `ana()` (toward +w), `kata()` (toward -w), `movew(n)` |

```flywheel
var player = <vector2 x=0 y=0>
player .= north(2)
player .= east()
print player                              # <vector2 x=1 y=2>
print vector4().ana(3).kata().forward()   # <vector4 x=0 y=0 z=1 w=2>
```

`a..b` is a `tuple` of every point from `a` to `b`, both included, one unit step at a time (the last step on an axis is shorter when the distance is a fraction). Each step moves along the axis with the most distance left (the later axis first on a tie: w, z, y, then x), so the path stays close to the straight line:

```flywheel
print <vector2 x=0 y=0>..<vector2 x=2 y=2>
# (<vector2 x=0 y=0>, <vector2 x=0 y=1>, <vector2 x=1 y=1>, <vector2 x=1 y=2>, <vector2 x=2 y=2>)
for cell in spawn..goal run visit(cell)
```

Also: `+` and `-` (vectors), unary `-`, `*`, `/`, and `//` (floored) by a number, `==`, `dot`, `cross` (vector3), `length()`, `length_squared()`, `normalized()` (length 1; zero stays zero), `lerp(to, t)`, `distance(other)`, `manhattan(other)` (steps along the grid), `chebyshev(other)` (king moves), `abs()`, `sign()`, `min(other)`, `max(other)`, `clamp(low, high)`, `scaled(other)` (component by component), `neighbors()` (the cells one step away along each axis), `turned_left()`/`turned_right()` (vector2), `toward(to, step)` (at most `step` closer), `limited(length)`, `reflected(normal)`, and `angle_to(other)` (degrees; vector2 and vector3), `angle()`, `rotated(degrees)`, `cross(other)` (a number), and `vector2.from_angle(degrees)` (vector2: counterclockwise from +x with y up), `projected()` (vector4: x, y, z divided by w), `extend(n)` (one dimension more), `xy()`/`xyz()` (fewer), and `to_array()`. They print as their markup: `<vector2 x=1 y=2>`, `<vector2 x=0.5 y=-2>`.

## Inheritance

`class Dog extends Animal` inherits fields and methods. The base class's fields come first in the subclass's field order (and its generated constructor). A subclass may override a method with exactly the same parameter and return types; a different signature is a compile error. `super.method(...)` calls the base class's implementation, `super.constructor(...)` runs the base class's constructor (or assigns its fields in order when it has none), and `super.field` reads an inherited field.

```flywheel
class Animal
    string name
    function speak() returns string
        return "..."
    end
    function introduce() returns string
        return "{this.name} says {this.speak()}"
    end
end
class Dog extends Animal
    function speak() returns string
        return "Woof"
    end
end
Animal pet = Dog("Rex")
print pet.introduce()   # Rex says Woof
```

Method calls dispatch on the receiver's runtime class whenever subclasses or implementations differ; when every possible class uses the same method the call is direct. Because the whole program is compiled together, the set of possible classes is known statically. A subclass value converts implicitly to its base class or interface (including nullable forms). Redeclaring an inherited field is an error, and inheritance cycles are rejected.

If a base class defines a constructor and the subclass does not, the subclass inherits it only when every field the inherited constructor does not set has a default.

### Multiple inheritance

A class may extend several classes: `class Person extends Named, Aged`. Its fields are those of each base in order, then its own; a field reached along two paths (from a shared ancestor) appears once, while two different fields of the same name are a compile error. A `Person` is both a `Named` and an `Aged`, converts to either, and `is` tests either.

Methods resolve along the class's **linearization** (C3, as in Python): the class first, then its bases so that every class comes before its own bases and the declared order of bases is kept. With `class C extends A, B`, a method of `A` wins over one of `B`, and an order with no consistent linearization (`class C extends A, B` where `B` extends `A`) is rejected. `super.method(...)` calls the next implementation after the current class in that order; `super.Base.method(...)` names the base explicitly, and `super.Base.constructor(...)` runs a particular base's constructor.

```flywheel
class Named
    string name
    function describe() returns string
        return "named " + this.name
    end
end
class Aged
    int age = 0
    function describe() returns string
        return "aged {this.age}"
    end
end
class Person extends Named, Aged
    constructor(string name, int age)
        super.Named.constructor(name)
        this.age = age
    end
    function describe() returns string
        return super.describe() + ", " + super.Aged.describe()
    end
end
print Person("Ann", 30).describe()   # named Ann, aged 30
```

Fields keep their slot when no class in the program uses multiple inheritance; otherwise reading a field through a base type that other bases precede chooses its slot from the runtime class.

## Interfaces

An interface lists method signatures. `class Circle implements Shape, Named` must provide (or inherit) every method with a matching signature. Interfaces may extend other interfaces. Values of interface type dispatch to the implementing class; interfaces cannot be constructed.

```flywheel
interface Shape
    function area() returns double
end
class Square implements Shape
    double side
    function area() returns double
        return this.side * this.side
    end
end
Shape[] shapes = [Square(2.0)]
print shapes[0].area()
```

## Type tests and casts

`value is Type` tests the runtime class of a class or interface value (null is never an instance). `value as Type` is a checked cast: upcasts are free, downcasts raise `CastError` on mismatch, and `as Type?` yields null instead. Casting between unrelated classes is a compile error. For non-class types, `x is T` is decided statically; for a nullable primitive it tests for presence.

Conditions narrow variables. Inside `if pet is Dog do`, `pet` has type `Dog`. A narrowed local cannot be reassigned in that block. A narrowed module global is re-checked on each read, because a call could change it.

## Enums

```flywheel
enum Color
    Red, Green
    Blue
end
var c = Color.Green
print c, c.name, c.value    # Green Green 1
print Color.values()        # [Red, Green, Blue]
print Color.from_name("Blue") otherwise Color.Red
```

Members are separated by commas or newlines. Enum values are compact integers (`.value` is the member index), print as their member name, support `==` and `!=`, and can be map keys, set elements, and JSON values (encoded by name). `int(c)` converts explicitly. `Color.from_name(text)` returns `Color?`.

### Enums with data

A member can carry fields, written like a parameter list. Such an enum is a family of immutable values, one shape per member:

```flywheel
enum Shape
    Circle(double radius)
    Rect(double width, double height)
    Empty
end

function area(Shape s) returns double
    match s
        case Shape.Circle(r) do
            return 3.14159 * r * r
        case Shape.Rect(w, h) do
            return w * h
        case Shape.Empty do
            return 0.0
    end
end

Shape[] shapes = [Shape.Circle(1.0), Shape.Rect(2.0, 3.0), Shape.Empty]
print shapes[1], Shape.Circle(2.0).radius   # Shape.Rect(width=2, height=3) 2
```

`Shape.Circle(1.0)` constructs a member (fields may have defaults); a member without fields is written as a value, `Shape.Empty`. The enum itself cannot be constructed. Fields are `readonly` and readable by name on a value whose static type is the member (`Shape.Circle(2.0).radius`, or after `case Shape.Circle c`). Members print as `Shape.Circle(radius=1)`, and `==` compares the member and its field values (deeply, through nested enum values, arrays, and tuples). A `match` on the enum is exhaustive when every member is covered. Internally the enum is a base class and each member a subclass, so `case Shape.Circle c` and `s is Shape.Circle` also work. Enums with data are not hashable, so they cannot be map keys or set elements.

## Pattern matching

`match` compares one value against a sequence of cases:

```flywheel
function describe(Shape shape) returns string
    match shape
        case Circle c if c.radius > 10.0 do
            return "big circle"
        case Circle c do
            return "circle"
        case Square do
            return "square"
    end
end

match code
    case 0 do
        print "ok"
    case 1, 2 do
        print "warning"
    case 3..9 do
        print "error"
    else do
        print "unknown"
end
```

Case patterns:

| Pattern | Matches |
|---|---|
| `case 1, 2, "x"` | equal values (any expression); several values separated by commas |
| `case 1..5` / `case 1..<5` | numbers or chars in the inclusive or half-open range |
| `case Color.Red` or `case Red` | an enum member (unqualified names work when the subject is an enum) |
| `case null` | null (nullable subjects) |
| `case Circle c` / `case Circle` | instances of a class or interface; `c` is bound with that type |
| `case int n` | the present value of a nullable subject such as `int?` |
| `case ok v` / `case error e` | the variants of a `Result<T,E>`, binding the payload |
| `case Shape.Circle(r)` | a member of an enum with data, binding (or comparing) its fields in order |
| `case [x, y]` | a tuple or array with exactly that many elements, binding (or comparing) them |

In the destructuring patterns, a bare name binds that element, `_` skips it, any other expression is compared with `==`, and patterns nest: `case [Shape.Rect(w, _), 0] do`. A tuple pattern whose parts all bind always matches tuples of that length; an array pattern also checks the length.

### Destructuring declarations

`var (a, b) = pair` and `var [x, y] = items` declare one name per element of a tuple or array (`const` works too, and `_` skips an element). The number of names must equal the number of elements: tuples are checked by the compiler, arrays raise `ValueError` when the lengths differ.

```flywheel
function min_max(int[] xs) returns [int, int]
    var sorted = xs.copy()
    sorted.sort()
    return [sorted[0], sorted[sorted.length - 1]]
end
var (low, high) = min_max([3, 1, 2])
```

Any case may add a guard: `case Circle c if c.radius > 1.0 do`. The subject is evaluated once. Cases are tried in order, and only the first matching case runs; there is no fallthrough.

Without `else`, a `match` must be exhaustive. The compiler checks enum members, `true`/`false`, `ok`/`error`, `null` plus a type pattern for nullable values, and every concrete class that can have the subject's static type. Guarded cases do not count toward exhaustiveness. A non-exhaustive match is a compile error naming the missing cases.

### Match expressions

`match` is also an expression: each case is `case pattern => value` and the else is `else => value`, and the match produces the value of the case that matches. Patterns, guards, bindings, and exhaustiveness are those of the statement. The cases may be written on their own lines or share one:

```flywheel
function area(Shape s) returns double
    return match s
        case Shape.Circle(r) => 3.14159 * r * r
        case Shape.Rect(w, h) => w * h
        case Shape.Empty => 0.0
    end
end

string size = match count
    case 0 => "none"
    case 1..9 => "a few"
    case int n if n < 100 => "{n}, many"
    else => "lots"
end
print match grade case 'A', 'B' => "good" else => "keep going" end
```

The values of the cases decide the type of the match, as the returns of a lambda do: they must have one type (or one widens to the other), unless the context gives the type, as in `double d = match n case 0 => 1 else => 2.5 end` or `string? s = match ... case ... => null ...`. A case value is a single expression; statements need the `do` blocks of a match statement.

## Generics

Classes and top-level functions can declare type parameters:

```flywheel
class Box<T>
    T value
    function map_to_string(function(T) returns string f) returns string
        return f(this.value)
    end
end
function first<T>(T[] items) returns T
    return items[0]
end

var b = Box(5)                 # Box<int>, inferred from the argument
Box<string> s = Box("hi")      # type arguments can also come from the declared type
print first([1, 2]), first<double>([1.5])
var pick = first<string>       # an instantiated generic function as a value
```

Generics are monomorphized: every distinct set of type arguments compiles a separate copy, so generic code runs as fast as hand-written code. Type arguments are written directly after the name with no space (`Box<int>`); with a space, `a <b` is a comparison or markup. Arguments are inferred from call arguments (unifying parameter types such as `T[]`, `map<K, V>`, `T?`, and function types) and, for constructors, from the expected type. If a parameter cannot be inferred, write the arguments explicitly.

Generic bodies are type-checked when instantiated, like C++ templates; a generic that is never used is not checked.

### Constraints

A type parameter can require an interface or base class (`T implements Named`, `T extends Shape`) or a built-in capability: `T is numeric`, `T is comparable` (numbers, `string`, `char`, or classes with `operator <`), or `T is hashable` (valid map keys). A type argument that does not satisfy the constraint is reported at the call or type, with the constraint, instead of somewhere inside the generic body:

```flywheel
function largest<T is comparable>(T[] items) returns T
    var best = items[0]
    for x in items do
        if x > best do
            best = x
        end
    end
    return best
end
```

### Generic methods

Methods can declare their own type parameters, inferred from the arguments like generic functions:

```flywheel
class Box<T>
    T value
    function map<U>(function(T) returns U f) returns Box<U>
        return Box<U>(f(this.value))
    end
end
print Box(4).map(function(int x) => "n{x}").value   # n4
```

Each instantiation is a separate non-virtual method: a subclass cannot override a generic method.

## Optional values

Any type can be made nullable with `?`: `int?`, `double?`, `bool?`, `char?`, `Color?`, `Person?`, `string[]?`.

```flywheel
int? port = null
print port otherwise 8080    # `otherwise` supplies a fallback when the left side is null
if port != null do
    print port + 1          # narrowed to int
end
function find(int[] xs, int x) returns int?
    for i, item in xs do
        if item == x do
            return i
        end
    end
    return null
end
```

Nullable primitives store present values in a small heap box, so `int?` costs an allocation; `null` costs nothing. `==` and `!=` compare presence and value (`a == 5` is false for null). Arithmetic and ordering need non-null operands: check for null, use `otherwise`, or cast with `int(x)` (which raises `CastError` for null).

Null checks narrow variables in `if`, `while`, and the right side of `and`/`or`: `if x != null do`, `while item != null do`, and `x != null and x > 0`. After `if x == null do return end` (an early exit), the rest of the block sees `x` as non-null. Narrowed reads are null-checked, so narrowing stays sound even if the variable is reassigned. Member access on a nullable class value is also checked automatically.

`a otherwise b` evaluates `b` only when `a` is null. The result is non-null unless `b` is nullable too. A line that ends in `otherwise` continues on the next. (Before Flywheel 2.25 this was written `a ?? b`; `??` is now a compile error that suggests `otherwise`.)

## Characters and strings

`char` is a Unicode scalar value, written `'a'`, `'é'`, `'\n'`, or `'\u{1F600}'`. Chars compare with `== != < <= > >=`, convert explicitly with `int(c)`, `char(65)`, `char("x")`, and `string(c)`, and concatenate with strings (`"a" + 'b'`). `s[i]` returns a `char`; `for c in text` iterates characters; `'x' in text` tests membership.

Strings are UTF-8, and every length and index counts characters (Unicode scalar values), not bytes: `"héllo".length` is 5. String methods are listed in the [library reference](../stdlib/README.md#strings).

Identifiers may use non-ASCII letters (`var größe = 3`). Punctuation, symbol, and emoji blocks are rejected. Names are compared by exact UTF-8 bytes; there is no Unicode normalization.
