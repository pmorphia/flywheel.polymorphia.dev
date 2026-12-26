<!-- errors
invalid base64
invalid base64url
invalid base64 character '*'
base64 data continues after '='
truncated base64 data
invalid hex digit
invalid hex digit in '*'
hex text must have an even number of digits
hex text needs an even number of digits
invalid percent escape in '*'
invalid percent-encoding
-->
# Text that is not in this encoding

```text
invalid base64
```

The text was cut off, has other characters in it, or is in a different encoding. URLs and tokens often use base64url, which has functions of its own.

This causes it:

```flywheel
import encoding
print encoding.base64_decode("not base64!")
```

This works:

```flywheel
import encoding
var text = encoding.base64_encode("hello")
print text, encoding.base64_decode(text)
```

## Messages explained here

- `base64 data continues after '='`
- `truncated base64 data`
- `invalid hex digit`
- `hex text must have an even number of digits`
- `hex text needs an even number of digits`
- `invalid percent escape in '…'`
- `invalid percent-encoding`
