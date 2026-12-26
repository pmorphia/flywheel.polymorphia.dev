<!-- errors
event attribute '*' expects JavaScript text, a function() returns void, or a function(string value) returns void
-->
# The value of an event attribute

```text
event attribute '…' expects JavaScript text, a function() returns void, or a function(string value) returns void
```

An `on...` attribute takes a function with no parameters, or one that gets the value of the element as a `string`, and returns nothing. A string is run as JavaScript.

This causes it:

```flywheel
import html.*
print <button onclick={function(int n) => n}>Go</button>
```

This works:

```flywheel
import html.*
print <button onclick={function()
    print "clicked"
end}>Go</button>
```
