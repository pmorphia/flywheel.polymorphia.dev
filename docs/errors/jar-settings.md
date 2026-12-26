<!-- errors
'*' cannot be a jar id *
unknown jar setting '*' *
classpath entry * does not exist
-->
# Settings of a jar

```text
'…' cannot be a jar id …
```

`jar.cw`, next to the source file, describes the jar under the heading `# Jar`. An `id` is lower-case, and files of the `classpath` are given relative to `jar.cw`.

What to do:

- Allowed entries are `id`, `name`, `description`, `version`, `class`, and `classpath`.
- Write each as a line of its own: `> id = my-program`.

## Messages explained here

- `unknown jar setting '…' …`
- `classpath entry … does not exist`
