<!-- errors
type:HttpError
-->
# HttpError

An HTTP request got no usable answer. An answer with a status such as 404 or 500 is not an error: check `response.status`.

For example:

```flywheel norun
import web
try
    var r = web.get("https://example.com/")
    print r.body if r.status == 200 else "status {r.status}"
catch HttpError e
    print "no answer"
end
```
