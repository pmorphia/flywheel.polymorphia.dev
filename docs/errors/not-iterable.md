<!-- errors
for requires an array, tuple, string, map, set, or a class with iterator() or next()
for over * requires iterator() or next() returning a nullable value
* is not iterable
* is not iterable (define next() or iterator())
cannot iterate over *
iterator() must return an object with next()
next() must return a nullable value such as T?; null ends the loop
iterator loops bind one name
operator .. used by `for` must return a tuple or an array
iteration
-->
# This value cannot be looped over

```text
for requires an array, tuple, string, map, set, or a class with iterator() or next()
```

`for` walks through collections, strings, and ranges, and classes with a `next()` method that returns `null` at the end. To repeat something `n` times, loop over a range.

This causes it:

```flywheel
int n = 3
for i in n do
    print i
end
```

This works:

```flywheel
int n = 3
for i in 0..<n do
    print i
end
```

## Messages explained here

- `for over … requires iterator() or next() returning a nullable value`
- `… is not iterable`
- `cannot iterate over …`
- `iterator() must return an object with next()`
- `next() must return a nullable value such as T?; null ends the loop`
- `iterator loops bind one name`
- `operator .. used by 'for' must return a tuple or an array`
