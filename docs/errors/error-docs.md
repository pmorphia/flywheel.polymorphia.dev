<!-- errors
docs expects a link in quotes, such as docs "https://example.com/errors/bad-input"
docs expects a link in quotes, such as docs "https://example.com/errors/bad-input"*
an error type with docs already has a docs field
an error type with docs already has a docs field*
-->
# docs needs a link

```text
docs expects a link in quotes, such as docs "https://example.com/errors/bad-input"
```

`error Name docs "link"` gives an error type a page of its own: when nothing catches the error, the traceback ends with that link. The link is a plain string after `docs`, on the same line, and is also readable as `e.docs`.

This causes it:

```flywheel
error BadInput docs https
```

This works:

```flywheel
error BadInput(int line) docs "https://example.com/errors/bad-input"
try
    throw BadInput(3) with "unexpected comma"
catch BadInput e
    print e.line, e.docs
end
```

## Messages explained here

- `an error type with docs already has a docs field`
