<!-- errors
socket is closed
expected a socket
expected net.*
receive limit must be positive
set_timeout expects seconds
send needs connect(host, port) first; or use send_to
reply needs a packet received first
a UDP packet holds at most 65507 bytes
wait expects seconds
-->
# The socket cannot be used like this

```text
socket is closed
```

The socket was already closed, or the step before this one is missing: a UDP socket needs `connect` before `send`, and a received packet before `reply`.

This causes it:

```flywheel
import net
var link = net.udp()
link.send("hello")
```

This works:

```flywheel
import net
var link = net.udp()
print link.send_to("hello", "127.0.0.1", 9)
link.close()
```

## Messages explained here

- `expected a socket`
- `expected net. …`
- `receive limit must be positive`
- `set_timeout expects seconds`
- `send needs connect(host, port) first; or use send_to`
- `reply needs a packet received first`
- `a UDP packet holds at most 65507 bytes`
- `wait expects seconds`
