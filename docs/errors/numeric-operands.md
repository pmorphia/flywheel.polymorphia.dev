<!-- errors
operator '*' requires compatible numeric operands
operator '*' requires numbers, got * and *
operator * needs numbers, got * and *
operator '**' requires numbers, got * and *
unsupported operand types for *: * and *
unsupported numeric operator '*'
unary operator requires a number
cannot negate *
cannot add * and *; use string(...) or interpolation
unknown operator *
unknown operator '*'
* requires numeric arguments
* requires a number
* requires integer arguments
* requires an integer
* expects a number
* expects an int
* expects ints
* needs arguments with a lossless common numeric type
no lossless common numeric type; use an explicit cast
the operator *
-->
# This operator needs matching numbers

```text
operator '…' requires compatible numeric operands
```

Arithmetic works on numbers of types that fit together. To join text and numbers, use interpolation. To mix integer and floating variables, cast one of them.

This causes it:

```flywheel
int count = 3
print "items: " - count
```

This works:

```flywheel
int count = 3
double share = 0.5
print "items: {count}"
print double(count) * share
```

## Messages explained here

- `operator '…' requires numbers, got … and …`
- `operator … needs numbers, got … and …`
- `operator '**' requires numbers, got … and …`
- `unsupported operand types for …: … and …`
- `unsupported numeric operator '…'`
- `unary operator requires a number`
- `cannot negate …`
- `cannot add … and …; use string(...) or interpolation`
- `unknown operator …`
- `unknown operator '…'`
- `… requires numeric arguments`
- `… requires a number`
- `… requires integer arguments`
- `… requires an integer`
- `… expects a number`
- `… expects an int`
- `… expects ints`
- `… needs arguments with a lossless common numeric type`
- `no lossless common numeric type; use an explicit cast`
- `the operator …`
