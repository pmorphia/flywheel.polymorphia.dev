<!-- errors
duplicate tag '*' in element family
-->
# Declaring your own tags

```text
duplicate tag '…' in element family
```

Each line of an `elements` block declares one tag with all of its attributes. Merge the two lines.

This causes it:

```flywheel
elements widgets
    my-card: title
    my-card: size
end
```

This works:

```flywheel
elements widgets
    my-card: title, size
end
print <my-card title="Hi" size={2}></my-card>
```
