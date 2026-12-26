<!-- errors
connection closed before the response *
connection closed inside a chunked body
connection failed or timed out while reading the response
connection failed while sending the request
invalid HTTP status line
invalid header '*'
response body is too large
response headers are too large
too many redirects
-->
# An HTTP request failed

```text
connection closed before the response …
```

No complete answer arrived. The server closed the connection, took longer than the timeout, or does not speak HTTP on this port. A status such as 404 is not an error: read `response.status`.

For example:

```flywheel norun
import web
try
    var r = web.fetch("GET", "https://example.com/", "", {}, 10.0)
    print r.status
catch HttpError e
    print "no answer:", e.message
end
```

## Messages explained here

- `connection closed inside a chunked body`
- `connection failed or timed out while reading the response`
- `connection failed while sending the request`
- `invalid HTTP status line`
- `invalid header '…'`
- `response body is too large`
- `response headers are too large`
- `too many redirects`
