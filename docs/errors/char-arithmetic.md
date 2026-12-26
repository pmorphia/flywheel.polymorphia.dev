<!-- errors
operator '*' is not defined for char; convert with int(c) first
char() converts an integer code point or a one-character string
char() requires a string holding exactly one character
cannot convert to char
operator * needs numbers, got char and *
operator * needs numbers, got * and char
unsupported operand types for *: char and *
unsupported operand types for *: * and char
-->
# A char is not a number

```text
operator '…' is not defined for char; convert with int(c) first
```

A `char` is a character. Get its number with `int(c)`, calculate, and go back with `char(n)`.

This causes it:

```flywheel
var c = 'a'
print c + 'b'
```

This works:

```flywheel
var c = 'a'
print char(int(c) + 1)
```

## Messages explained here

- `char() converts an integer code point or a one-character string`
- `char() requires a string holding exactly one character`
- `cannot convert to char`
- `operator … needs numbers, got char and …`
- `operator … needs numbers, got … and char`
- `unsupported operand types for …: char and …`
- `unsupported operand types for …: … and char`
