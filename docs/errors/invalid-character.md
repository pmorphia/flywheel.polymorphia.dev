<!-- errors
invalid character
unexpected character '*'
-->
# Character that is not part of the language

```text
invalid character
```

The marked character has no meaning outside a string: `$`, `&`, `|`, `!`, `~`, `^`, a curly quote, or an emoji, for example. It often comes from another language or from text copied out of a document.

This causes it:

```flywheel
var a = true
var b = false
print a && b
```

This works:

```flywheel
var a = true
var b = false
print a and b, a or b, not a
```

`&&`, `||`, and `!` of other languages are `and`, `or`, and `not` here. Curly quotes from a word processor must be replaced by `"`.

## Messages explained here

- `unexpected character '…'`
