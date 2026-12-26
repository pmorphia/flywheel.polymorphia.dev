<!-- errors
send on a closed channel
channel capacity must be non-negative
channels cannot carry void
thread.channel needs an element type: *
-->
# The channel cannot be used like this

```text
send on a closed channel
```

A closed channel takes no more values. Let the sender close it, after its last `send`, and have receivers stop at `null`.

This causes it:

```flywheel
import thread
var c = thread.channel<int>()
c.close()
c.send(1)
```

This works:

```flywheel
import thread
var c = thread.channel<int>()
c.send(1)
c.close()
var item = c.receive()
while item != null do
    print item
    item = c.receive()
end
```

## Messages explained here

- `channel capacity must be non-negative`
- `channels cannot carry void`
- `thread.channel needs an element type: …`
