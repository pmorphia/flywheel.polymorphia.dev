<!-- errors
enum * is constructed through a member, such as *(...)
enum * cannot be constructed; use one of its members
-->
# An enum value is one of its members

```text
enum … is constructed through a member, such as …(...)
```

Name the member: `Color.Red`, or `Shape.Circle(2.0)` when it carries data. To find a member by its text, use `from_name`.

This causes it:

```flywheel
enum Shape
    Circle(double radius)
    Empty
end
var s = Shape(2.0)
```

This works:

```flywheel
enum Shape
    Circle(double radius)
    Empty
end
enum Color
    Red, Green
end
var s = Shape.Circle(2.0)
print s, Color.from_name("Red") otherwise Color.Green
```

## Messages explained here

- `enum … cannot be constructed; use one of its members`
