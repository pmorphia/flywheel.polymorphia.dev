<!-- errors
recursive component expansion is not supported
-->
# A component that contains itself

```text
recursive component expansion is not supported
```

A template is expanded where it is used, so one that uses itself would never end. Write a function that returns markup, which can call itself.

This causes it:

```flywheel
import html.*
component Tree = <ul><Tree /></ul>
print <Tree />
```

This works:

```flywheel
import html.*
function tree(int depth) returns element
    if depth == 0 do
        return <li>leaf</li>
    end
    return <ul>{tree(depth - 1)}</ul>
end
print tree(2)
```
