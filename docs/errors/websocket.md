<!-- errors
websocket is closed
websocket message too large
websocket handshake*
not a websocket request: *
wss:// is not supported yet; connect through a TLS proxy
a websocket URL starts with ws://, got '*'
-->
# WebSocket errors

```text
websocket is closed
```

The other side closed the connection, or it does not speak WebSocket at this address. Connections are made to `ws://` addresses. For `wss://`, put a proxy that handles TLS in between.

This causes it:

```flywheel
import websocket
websocket.connect("http://localhost:9/")
```

This works:

```flywheel norun
import websocket
try
    var socket = websocket.connect("ws://localhost:8080/chat")
    socket.send("hello")
catch NetworkError e
    print "disconnected:", e.message
end
```

## Messages explained here

- `websocket message too large`
- `websocket handshake`
- `not a websocket request: …`
- `wss:// is not supported yet; connect through a TLS proxy`
- `a websocket URL starts with ws://, got '…'`
