<!-- errors
expected \u{HEX}
expected \u{HEX}*
incomplete Unicode escape
incomplete Unicode escape*
invalid Unicode escape
invalid Unicode escape*
invalid escape '\u'
invalid escape '\u'*
-->
# Invalid Unicode escape

```text
expected \u{HEX}
```

A Unicode escape is `\u{`, then 1 to 6 hexadecimal digits, then `}`. The number must be a real character: at most `10FFFF`, and not a surrogate (`D800` to `DFFF`).

This causes it:

```flywheel
print "\u0041"
```

This works:

```flywheel
print "\u{41} \u{1F600}"
```

## Messages explained here

- `incomplete Unicode escape`
- `invalid Unicode escape`
- `invalid escape '\u'`
