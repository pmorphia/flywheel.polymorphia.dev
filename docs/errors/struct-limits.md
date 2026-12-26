<!-- errors
'*' is a struct; structs cannot be extended
structs cannot extend classes or implement interfaces; use a class for that
structs cannot declare *
structs have no *
struct fields are public and assignable; 'readonly' applies to class fields
struct field '*' has type *; struct fields are numbers, *
struct * contains itself; *
struct * cannot be used here
struct * does not have the layout of * *
-->
# What a struct cannot do

```text
'…' is a struct; structs cannot be extended
```

A struct is a small value, such as a point, that is copied wherever it goes. Its fields are numbers, bools, chars, enums, and other structs. Text, collections, inheritance, and constructors need a `class`.

This causes it:

```flywheel
struct User
    string name
end
```

This works:

```flywheel
struct Point
    double x
    double y
end
class User
    string name
    Point position = Point(0, 0)
end
print User("Ann").position.x
```

## Messages explained here

- `structs cannot extend classes or implement interfaces; use a class for that`
- `structs cannot declare …`
- `structs have no …`
- `struct fields are public and assignable; 'readonly' applies to class fields`
- `struct field '…' has type …; struct fields are numbers …`
- `struct … contains itself …`
- `struct … cannot be used here`
- `struct … does not have the layout of … …`
