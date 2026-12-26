<!-- errors
cannot implicitly convert * to *; use an explicit checked cast
cannot convert * to *
argument * of * must be *, not *
* expects *, got *
expected string
expected *
*: cannot convert a sequence of * items to a number
cannot use * as *
-->
# No implicit conversion between these types

```text
cannot implicitly convert … to …; use an explicit checked cast
```

A value has one type and another is needed. Flywheel converts on its own only when nothing can be lost, such as `int` to a wider integer. Say how the rest should happen, with a cast such as `string(n)`, `int(text)`, or `double(n)`.

This causes it:

```flywheel
int n = "42"
```

This works:

```flywheel
int n = int("42")
string s = string(n)
double d = double(n)
print n, s, d
```

## Messages explained here

- `cannot convert … to …`
- `expected string`
- `…: cannot convert a sequence of … items to a number`
- `cannot use … as …`
