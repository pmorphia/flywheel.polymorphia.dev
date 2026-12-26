<!-- errors
* unavailable in a --web program*
a --web program cannot serve HTTP (a page cannot listen for connections)
receive on an empty channel would wait forever: *
send on a full channel would wait forever: *
ffi is not available in --web builds
ffi needs a 64-bit *
-->
# Not available with --web

```text
… unavailable in a --web program
```

A program built with `flywheel --web` runs in a page, which cannot start processes, open sockets, or load libraries, and has a single thread. Do that part in a program on a server.

For example:

```flywheel
if __os__ == "browser" do
    print "no processes here"
else
    print "all features"
end
```

## Messages explained here

- `a --web program cannot serve HTTP (a page cannot listen for connections)`
- `receive on an empty channel would wait forever: …`
- `send on a full channel would wait forever: …`
- `ffi is not available in --web builds`
- `ffi needs a 64-bit …`
