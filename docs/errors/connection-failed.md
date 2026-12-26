<!-- errors
cannot connect to *
cannot resolve '*'
cannot resolve '*' (error *)
cannot resolve '*': *
cannot resolve HTTP host '*'
cannot read socket address
accept failed: *
send failed: *
receive failed: *
socket initialization failed
cannot open UDP on *
-->
# No connection

```text
cannot connect to …
```

The other computer was not found or did not answer. The name may be misspelled, the network may be down, or nothing listens on that port. This happens to every program at some time, so catch it.

This causes it:

```flywheel
import net
net.connect("127.0.0.1", 1)
```

This works:

```flywheel
import net
try
    net.connect("127.0.0.1", 1)
catch NetworkError e
    print "no connection, try again later"
end
```

## Messages explained here

- `cannot resolve '…'`
- `cannot resolve HTTP host '…'`
- `cannot read socket address`
- `accept failed: …`
- `send failed: …`
- `receive failed: …`
- `socket initialization failed`
- `cannot open UDP on …`
