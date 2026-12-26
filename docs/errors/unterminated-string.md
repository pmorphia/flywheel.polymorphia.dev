<!-- errors
unterminated string
unterminated string*
unterminated escape
-->
# Unterminated string

```text
unterminated string
```

A string starts with `"` and must end with `"` on the same line. The closing quote is missing, or a quote inside the text ended the string early and the rest of the line opened a new one.

This causes it:

```flywheel
print "Hello
```

This works:

```flywheel
print "Hello"
print "She said \"hi\""        # a quote inside a string is written \"
```

For text over several lines, put `\n` where each line ends, or join strings with `+`.

## Messages explained here

- `unterminated escape`
