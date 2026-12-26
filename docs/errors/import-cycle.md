<!-- errors
module '*' imports itself
import cycle: *
*import cycle*
-->
# Modules that import each other

```text
module '…' imports itself
```

Each module runs once, before the ones that import it. When two need each other, neither can be first. Move what both use into a third module that imports neither.

What to do:

- Say `player.fw` imports `world.fw`, and `world.fw` imports `player.fw` for the class `Position`.
- Put `Position` into `position.fw`.
- Import `position` in both, and remove the import that closed the circle.

## Messages explained here

- `import cycle: …`
- `…import cycle`
