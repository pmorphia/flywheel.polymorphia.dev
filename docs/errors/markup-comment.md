<!-- errors
unterminated markup comment: expected '*'
unterminated markup comment: expected '*'*
-->
# Unterminated comment in markup

```text
unterminated markup comment: expected '-->'
```

A comment between tags starts with `<!--` and ends with `-->`.

This causes it:

```flywheel
import html.*
print <p><!-- note </p>
```

This works:

```flywheel
import html.*
print <p><!-- note -->text</p>
```
