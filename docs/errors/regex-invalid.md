<!-- errors
invalid regular expression*
regular expression failed*
Invalid regular expression*
-->
# Invalid regular expression

```text
invalid regular expression
```

The pattern has a mistake, such as a bracket that is not closed or a `*` with nothing before it. To find a character that has a meaning, such as `(`, put a backslash before it, which is written `\\` in a string.

This causes it:

```flywheel
import regex
print regex.contains("(", "a(b")
```

This works:

```flywheel
import regex
print regex.contains("\\(", "a(b"), regex.find("[0-9]+", "room 12")
```

## Messages explained here

- `regular expression failed`
- `Invalid regular expression`
