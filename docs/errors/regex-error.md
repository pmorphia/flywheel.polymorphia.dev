<!-- errors
type:RegexError
-->
# RegexError

A regular expression has a mistake or could not be applied. See [invalid regular expression](regex-invalid.md).

For example:

```flywheel
import regex
try
    print regex.contains("[", "a[b")
catch RegexError e
    print "bad pattern"
end
```
