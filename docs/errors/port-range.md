<!-- errors
port must be in 0..65535
HTTP port must be in 0..65535
port
-->
# Not a port number

```text
port must be in 0..65535
```

A port is a number from 0 to 65535.

This causes it:

```flywheel
import web
web.serve("/", function() => "hi", 80000)
```

This works:

```flywheel
import net
var server = net.listen("127.0.0.1", 0)
print server.port() > 0
server.close()
```

## Messages explained here

- `HTTP port must be in 0..65535`
