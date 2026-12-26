<!-- errors
'*' outside a loop
* requires a loop
-->
# break and continue outside a loop

```text
'…' outside a loop
```

`break` leaves the nearest loop and `continue` goes on with its next round. Outside a loop there is nothing to leave. To stop a function early, use `return`.

This causes it:

```flywheel
function f()
    break
end
f()
```

This works:

```flywheel
for i in 1..10 do
    if i == 2 run print "two"
    if i == 4 do
        break
    end
end
```

## Messages explained here

- `… requires a loop`
