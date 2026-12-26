# The web

`flywheel --web` builds a program for the browser. It compiles to WebAssembly (wasm32) and links with [Emscripten](https://emscripten.org) against a web build of the runtime:

```sh
flywheel --web game.fw                 # game.html, game.js, game.wasm, game.data
flywheel --web game.fw -o site/play.html
flywheel --web tool.fw -o tool.js      # no page: tool.js and tool.wasm, for node or your own page
```

The files are static. Serve their directory over HTTP (`python3 -m http.server`, or any web server) and open the `.html`. Browsers don't load WebAssembly from `file://` pages. A `.js` output also runs under node (`node tool.js`).

`--web` needs Emscripten at build time, and only then. Flywheel looks for `emcc` next to the copy it was built with, then on `PATH`, then in `$EMSDK` and the usual install directories. The web runtime is built with the compiler when Emscripten is installed (CMake option `FLYWHEEL_WEB`, on by default when `emcmake` is found) and installed as `lib/web/libflywheel_runtime.a`. `-O3` and `-g` carry over to the link.

## The page

The `.html` page holds a canvas and a console. The program's output (`print`, errors and tracebacks) appears in the console and in the browser's developer console. When the program opens a window (Aperture, or SDL directly), the canvas fills the browser window, at the screen's pixel density, and the console shrinks to a strip along the bottom. SDL reports the browser window's size as the window's; open the window resizable to follow it as the page resizes.

Query parameters in capitals become environment variables, and `arg` parameters become program arguments:

```
game.html?APERTURE_FRAMES=300&arg=--level&arg=3
```

## Logging

`--web` logs each step of the build to standard error, prefixed `flywheel: web:` with the milliseconds since it started: where it found the web runtime and Emscripten, the native imports and the objects and flags they produced, the wasm object it compiled, every file it preloads into `/app` and every one it skips, the full `emcc` command line, how long the link took, and the size of each output file.

The page logs to the browser's developer console, prefixed `[flywheel N ms]`: the browser, window size and pixel density, whether WebGL 2 is available (with its renderer and extensions), each file it fetches, download progress and run dependencies, `preRun`, the working directory, environment variables from the query, the files in `/app`, when `main` starts and how the program ends (exit status or abort), each `getContext` call on the canvas, every change to the canvas's size and drawing buffer, window resizes, focus and visibility changes, the first key press or click (from which browsers allow audio), lost WebGL contexts, uncaught errors and rejected promises, and every five seconds while the program runs, the frame rate and memory size. A `.js` build run under node logs the same way to standard error.

## Files

Everything under the program's directory is copied into the build (`.data`) and appears at `/app`, which is the working directory. Relative paths such as `ap.load_texture("bricks.png")`, `fs.read("levels/1.toml")` and `__dir__` work as they do natively. Directories named `.git`, `node_modules` or `build*` are left out, and so are earlier web builds: `.wasm` and `.data` files, and the `.js` and `.html` beside them. Files the program writes live in memory until the page closes.

Keep a web game in its own directory, so the build carries only what it needs. Flywheel warns when the directory holds more than 256 MB.

## What runs differently

A page has one thread, and nothing may block it. Flywheel uses Asyncify to turn blocking calls into waits that give control back to the browser, so ordinary top-to-bottom code needs no changes:

| | On the web |
|---|---|
| `while ap.frame() do ... end` | Each frame waits for the browser's next animation frame |
| `time.sleep(s)` | Waits without blocking the page |
| `spawn f()`, `thread.spawn` | Runs `f` to completion at once. The task's `join` returns its result or re-raises its error |
| `thread.channel` | Sending to a full bounded channel, or `receive` on an empty open one, raises `RuntimeError`, because no other thread could ever make progress. `try_receive` and unbounded channels work |
| `os.run`, `os.process`, pipelines, `os.start` | Raise `ProcessError` (no processes) |
| `web.get`, `web.post`, `web.fetch` | Raise `HttpError` (the client needs sockets; a `fetch`-based client is future work) |
| `net` sockets and listeners | Raise `NetworkError` |
| `web.serve`, `--desktop` windows | Unavailable |
| `input()` | Asks with the browser's prompt dialog; Cancel ends the input. Under node it reads standard input |
| `fs` | Works on the in-memory file system described above |

Everything else is the same program: numbers, strings, collections, classes, errors and tracebacks, JSON, regular expressions, compression, SQLite (in memory or on `/app`), and the library modules.

## Native imports

`import c` and `import cxx` modules are compiled with `emcc` for `--web`. Rust and Zig modules aren't supported there yet. Their `flywheel:` comments apply as follows:

- A comment without a platform applies to `--web` builds too.
- `// flywheel(web): ...` applies only to `--web` builds.
- `// flywheel(linux): ...` and the other platforms don't apply to `--web` builds.

`flywheel: pkg` names become Emscripten ports where one exists: `sdl3`, `sdl2`, `freetype2`, `zlib`, `libpng`, `libjpeg`, `harfbuzz`, `ogg`, `vorbis`, `bzip2` and `glfw3`. Emscripten downloads and builds a port the first time a program uses it. For any other package, give its flags with `// flywheel(web): cflags ...` and `// flywheel(web): ldflags ...`. C code can test `__EMSCRIPTEN__` or `FLYWHEEL_WEB`.

OpenGL becomes WebGL 2 (OpenGL ES 3.0). A native module that blocks in a loop of its own should wait for the next frame with `emscripten_sleep` or an `EM_ASYNC_JS` function, as Aperture does.

## Aperture

Aperture games build for the web unchanged:

```sh
cd mygame && flywheel --web main.fw
python3 -m http.server   # then open http://localhost:8000/main.html
```

Aperture draws with WebGL 2 there, and its shaders are rewritten from GLSL 330 to GLSL ES 3.00 as they compile. Some features depend on browser extensions:

- Float render targets (HDR, captured passes) need `EXT_color_buffer_float`, which desktop browsers have.
- Wireframe drawing needs `WEBGL_polygon_mode`, which recent Chrome has; elsewhere wireframes draw solid.
- Per-target blending and write masks in passes need `OES_draw_buffers_indexed`.

The game fills the page. A game that opens its window `RESIZABLE` gets the browser window's size and sees it change as the page resizes, as with a resized desktop window. A game opened at a fixed size keeps that size as its coordinate space, scaled to fit with bars where the shapes differ, as `virtual_size` does: `width()`, `window_size()` and the mouse stay in the size it asked for. `virtual_size(0, 0)` returns to that size, and `set_size` changes it rather than the canvas.

Shadow maps clamp at their edge instead of using a border color, which looks the same because Aperture treats points outside the map as lit. Browsers start audio only after the player clicks or presses a key on the page.

## Speed and size

The runtime's internal C++ exceptions use Emscripten's JavaScript-based exceptions, the kind Asyncify supports. Asyncify adds code to functions that can reach a wait. Expect a `.wasm` of 2–4 MB for a game, and somewhat slower CPU-heavy code than native. Drawing runs at the GPU's speed.
