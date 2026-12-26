<!-- errors
'with' expects a message, such as throw BadInput with "the input is bad"
'with' expects a message, such as throw BadInput with "the input is bad"*
expected 'with' before the message, such as throw "Name" with "message"
expected 'with' before the message, such as throw "Name" with "message"*
throw ... with expects a string message, got *
throw ... with expects a string message
throw ... with expects an error type or a string name, then a string message*
throw ... with expects an error type or a string name
-->
# throw ... with and its message

```text
'with' expects a message, such as throw BadInput with "the input is bad"
```

An error is thrown with its type or its name first, then `with`, then the message as a `string`. Use interpolation to put other values in the message.

This causes it:

```flywheel
throw "Offline" 503
```

This works:

```flywheel
int status = 503
try
    throw "Offline" with "the server answered {status}"
catch "Offline" e
    print e.message
end
```

## Messages explained here

- `expected 'with' before the message, such as throw "Name" with "message"`
- `throw ... with expects a string message, got …`
- `throw ... with expects an error type or a string name, then a string message`
