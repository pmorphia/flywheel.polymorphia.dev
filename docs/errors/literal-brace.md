<!-- errors
literal '}' must be doubled or set off by whitespace
literal '}' must be doubled or set off by whitespace*
-->
# A } that closes nothing

```text
literal '}' must be doubled or set off by whitespace
```

A `}` in a string or in markup text ends an interpolation. One that closes nothing has to be written `}}`, or have a space beside it.

This causes it:

```flywheel
print "a}b"
```

This works:

```flywheel
print "a}}b"
print "p { color: red; }"       # braces with spaces beside them are plain text
```
