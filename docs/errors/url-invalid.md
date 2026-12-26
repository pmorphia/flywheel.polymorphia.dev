<!-- errors
URL has no host ('*')
URL needs a scheme such as https:// ('*')
unsupported URL scheme '*'
invalid IPv6 host in URL '*'
invalid text after IPv6 host in URL '*'
invalid port in URL '*'
-->
# Invalid URL

```text
URL has no host ('…')
```

A URL has the form `https://host:port/path`. The scheme is `http` or `https`, the port is a number, and an IPv6 address stands in brackets.

This causes it:

```flywheel
import web
print web.get("example.com").status
```

This works:

```flywheel
import url
print url.parse("https://example.com:8080/items").host
```

Values that a person typed go through `encoding.url_encode` before they become part of a URL.

## Messages explained here

- `URL needs a scheme such as https:// ('…')`
- `unsupported URL scheme '…'`
- `invalid IPv6 host in URL '…'`
- `invalid text after IPv6 host in URL '…'`
- `invalid port in URL '…'`
