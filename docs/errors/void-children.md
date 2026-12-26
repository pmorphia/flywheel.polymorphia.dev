<!-- errors
void element <*> cannot have children
void element <*> cannot have text
void HTML elements cannot have children
void component <*> cannot have children
void component * has no children; 'attr inner' is not available
<*> cannot have children
mismatched closing tag: expected </*>, got </br>
expected </*>, got </br>
mismatched closing tag: expected </*>, got </hr>
expected </*>, got </hr>
mismatched closing tag: expected </*>, got </img>
expected </*>, got </img>
mismatched closing tag: expected </*>, got </input>
expected </*>, got </input>
mismatched closing tag: expected </*>, got </link>
expected </*>, got </link>
mismatched closing tag: expected </*>, got </meta>
expected </*>, got </meta>
-->
# This element has no children

```text
void element <…> cannot have children
```

Elements such as `br`, `img`, and `input`, and components declared `void`, hold nothing. Put the content next to them, or in an attribute.

This causes it:

```flywheel
import html.*
print <div><img src="cat.png">a cat</img></div>
```

This works:

```flywheel
import html.*
print <figure><img src="cat.png" alt="a cat"><figcaption>a cat</figcaption></figure>
```

## Messages explained here

- `void element <…> cannot have text`
- `void HTML elements cannot have children`
- `void component <…> cannot have children`
- `void component … has no children; 'attr inner' is not available`
- `<…> cannot have children`
