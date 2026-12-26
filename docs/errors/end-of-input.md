<!-- errors
end of input
cannot read input
cannot write input prompt
cannot write to standard output
-->
# End of input

```text
end of input
```

`input()` waits for a line, and there is none: the terminal was closed, or the file piped into the program has ended. `io.read_line()` gives `null` there in place of an error.

This causes it:

```flywheel
var name = input("Name? ")
print name
```

This works:

```flywheel
import io
io.write("Name? ")
var name = io.read_line()
print "Hello {name otherwise "stranger"}"
```

## Messages explained here

- `cannot read input`
- `cannot write input prompt`
- `cannot write to standard output`
