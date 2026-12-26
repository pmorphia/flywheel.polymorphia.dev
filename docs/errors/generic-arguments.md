<!-- errors
generic class * needs type arguments, such as *<int>
generic function * needs type arguments to be used as a value, such as *<int>
cannot infer type parameter * of *; write *<...>(...)
* expects * type argument(s)
* needs a type argument, such as *<int>
type arguments cannot be void
*<T> requires one *type
generic collection/Result requires two types
-->
# Type arguments are missing or do not fit

```text
generic class … needs type arguments, such as …<int>
```

The type parameter could not be worked out from the arguments. Write it after the name, with no space before `<`: `Box<int>`.

This causes it:

```flywheel
class Box<T>
    T[] items = []
end
var b = Box()
```

This works:

```flywheel
class Box<T>
    T[] items = []
end
var b = Box<int>()
b.items.push(1)
print b.items
```

## Messages explained here

- `generic function … needs type arguments to be used as a value, such as …<int>`
- `cannot infer type parameter … of …; write …<...>(...)`
- `… expects … type argument(s)`
- `… needs a type argument, such as …<int>`
- `type arguments cannot be void`
- `…<T> requires one …type`
- `generic collection/Result requires two types`
