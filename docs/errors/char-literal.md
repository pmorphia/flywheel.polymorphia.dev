<!-- errors
character literals hold exactly one character, such as 'a'
character literals hold exactly one character, such as 'a'*
character literals cannot interpolate
unterminated char literal
-->
# Character literals hold one character

```text
character literals hold exactly one character, such as 'a'
```

Single quotes write a `char`: exactly one character. Text, even empty text, is a `string` and uses double quotes.

This causes it:

```flywheel
var name = 'Ann'
```

This works:

```flywheel
var name = "Ann"
var initial = 'A'
print initial, name
```

## Messages explained here

- `character literals cannot interpolate`
- `unterminated char literal`
