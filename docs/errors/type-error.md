<!-- errors
type:TypeError
* is a string*
* expects a string
a string
a string or char
a one-character string
a number
an array
an object
len
weak
*[] is not a *
* expects string[]
* expects zero or one string argument
* expects an initial value and a function
json.*
-->
# TypeError

```text
… expects a string
```

Flywheel Lite and flywheel js check types while the program runs, and report a value that does not fit as a `TypeError`. The compiler finds the same mistakes before the program starts.

In Flywheel Lite, this causes it:

```flywheel
import math
print math.sqrt("16")
```

This works:

```flywheel
import math
print math.sqrt(double("16"))
```

`flywheel --check FILE` reports all such mistakes at once.

## Messages explained here

- `a string or char`
- `a one-character string`
- `… expects string[]`
- `… expects zero or one string argument`
- `… expects an initial value and a function`
