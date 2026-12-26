<!-- errors
cannot load TLS certificate '*'
cannot load TLS private key '*'
web.tls expects certificate file, key file, port, and an optional host
-->
# The certificate file cannot be loaded

```text
cannot load TLS certificate '…'
```

`web.tls` needs two PEM files, the certificate and the private key that belongs to it. A path is relative to the folder where the program was started.

This causes it:

```flywheel
import web
web.tls("no-cert.pem", "no-key.pem", 0)
```

This works:

```flywheel norun
import web
web.tls("cert.pem", "key.pem", 8443)
web.serve("/", function() => "hello", 8443)
```

For a test on your own computer: `openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -subj /CN=localhost`.

## Messages explained here

- `cannot load TLS private key '…'`
- `web.tls expects certificate file, key file, port, and an optional host`
