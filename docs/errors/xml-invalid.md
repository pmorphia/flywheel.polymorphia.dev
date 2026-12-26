<!-- errors
XML line *: *
-->
# Invalid XML

XML is stricter than HTML: every tag is closed, attribute values stand in quotes, there is one outermost element, and `&` is written `&amp;`.

This causes it:

```flywheel
import xml
print xml.parse("<a><b></a>")
```

This works:

```flywheel
import xml
print xml.parse("<a><b/></a>").name
```
