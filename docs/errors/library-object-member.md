<!-- errors
sqlite.database has execute, query, last_insert_id, and close
thread.channel has send, receive, try_receive, and close
thread.mutex has lock, unlock, and try_lock
thread.task has join and done
net.listener has accept, port, address, and close
net.socket has send, receive, *
net.udp_socket has send_to, *
io.file has read_line, read_all, lines, write, and close
hot has reload and enabled
unknown desktop.window method '*'
module 'desktop' has no member '*'; use desktop.window or desktop.Window
enum * supports values() and from_name(text)
enum values have .name and .value
weak references support get() and alive()
Result inspection expects no arguments
quantity has no *
-->
# No such member on this library object

```text
sqlite.database has execute, query, last_insert_id, and close
```

This kind of object has only the members that the message lists.

This causes it:

```flywheel
import thread
var lock = thread.mutex()
lock.acquire()
```

This works:

```flywheel
import thread
var lock = thread.mutex()
lock.lock()
lock.unlock()
print "done"
```

## Messages explained here

- `thread.channel has send, receive, try_receive, and close`
- `thread.mutex has lock, unlock, and try_lock`
- `thread.task has join and done`
- `net.listener has accept, port, address, and close`
- `net.socket has send, receive …`
- `net.udp_socket has send_to …`
- `io.file has read_line, read_all, lines, write, and close`
- `hot has reload and enabled`
- `unknown desktop.window method '…'`
- `module 'desktop' has no member '…'; use desktop.window or desktop.Window`
- `enum … supports values() and from_name(text)`
- `enum values have .name and .value`
- `weak references support get() and alive()`
- `Result inspection expects no arguments`
- `quantity has no …`
