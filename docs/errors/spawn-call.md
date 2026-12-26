<!-- errors
spawn expects a call
'spawn' expects a function call or a function, such as 'spawn work(5)'
'spawn' expects a function call or a function, such as 'spawn work(5)'*
thread.spawn expects a function taking no arguments
a task cannot join itself
unknown or unimplemented callable 'spawn'
undeclared identifier 'spawn'*
-->
# What spawn can start

```text
spawn expects a call
```

`spawn` runs a call on its own thread, and `thread.spawn` takes a function without parameters. Wrap a call with arguments in a lambda for the second.

This causes it:

```flywheel
var task = spawn 5
```

This works:

```flywheel
function work(int n) returns int
    return n * 2
end
var task = spawn work(21)
print task.join()
```

## Messages explained here

- `'spawn' expects a function call or a function, such as 'spawn work(5)'`
- `thread.spawn expects a function taking no arguments`
- `a task cannot join itself`
- `unknown or unimplemented callable 'spawn'`
- `undeclared identifier 'spawn'…`
