<!-- errors
weak expects one reference
weak<T> requires a non-null reference type such as a class or element
weak<T> requires one type
weak expects a reference value*
-->
# weak needs an object

```text
weak expects one reference
```

A weak reference points to an instance without keeping it alive, so it only makes sense for class instances and elements, not for numbers or strings.

This causes it:

```flywheel
var w = weak(5)
```

This works:

```flywheel
class Node
    int id = 1
end
var node = Node()
var w = weak(node)
print w.alive()
```

## Messages explained here

- `weak<T> requires a non-null reference type such as a class or element`
- `weak<T> requires one type`
- `weak expects a reference value`
