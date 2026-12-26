<!-- errors
TLS handshake with * failed (*)
cannot create a TLS *
cannot create TLS context: *
cannot initialize TLS cryptography (PSA error *)
no trusted root certificates were found for HTTPS *
-->
# A secure connection failed

```text
TLS handshake with … failed (…)
```

The server's certificate could not be verified, for example because it has expired or belongs to another name, or this system has no list of trusted certificates.

What to do:

- Open the address in a browser: if it warns too, the certificate is at fault.
- Check the date and time of your computer.
- In a small container, install the `ca-certificates` package, or set `SSL_CERT_FILE` to a CA bundle.

## Messages explained here

- `cannot create a TLS …`
- `cannot create TLS context: …`
- `cannot initialize TLS cryptography (PSA error …)`
- `no trusted root certificates were found for HTTPS …`
