<!-- errors
mismatched closing tag: expected </*>, got </*>
expected closing '>'
expected closing '>'*
expected opening tag
expected opening tag*
expected '/>'
expected '/>'*
expected '>'
expected '>'*
expected markup name
expected markup name*
unexpected text after markup
unexpected text after markup*
expected </*>, got </*>
-->
# The closing tag does not match

```text
mismatched closing tag: expected </…>, got </…>
```

Elements close in the reverse order in which they were opened. Here a tag is misspelled, closed too early, or missing its `>`.

This causes it:

```flywheel
import html.*
print <b>text</i>
```

This works:

```flywheel
import html.*
print <b><i>text</i></b>
```

## Messages explained here

- `expected closing '>'`
- `expected opening tag`
- `expected markup name`
- `unexpected text after markup`
- `expected </…>, got </…>`
