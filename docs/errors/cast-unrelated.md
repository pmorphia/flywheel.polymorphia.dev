<!-- errors
cannot cast * to unrelated type *
'as' casts between classes and interfaces; use *(value) for other conversions
unsupported cast source *
pattern type * does not match *
* can never match *
type pattern * requires a class or interface value
the conversion *
-->
# A cast between unrelated types

```text
cannot cast … to unrelated type …
```

`as` turns a base class or an interface into one of its subclasses. Other conversions are written as a call, such as `int(x)` or `string(x)`. A value that can never be of the type is reported here instead of at run time.

This causes it:

```flywheel
double d = 2.5
print d as int
```

This works:

```flywheel
double d = 2.5
print int(d)
```

## Messages explained here

- `'as' casts between classes and interfaces; use …(value) for other conversions`
- `unsupported cast source …`
- `pattern type … does not match …`
- `… can never match …`
- `type pattern … requires a class or interface value`
- `the conversion …`
