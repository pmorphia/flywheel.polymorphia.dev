<!-- errors
cannot load desktop backend*
desktop backend *
native webview failed
desktop callback failed
invalid desktop event
expected desktop.window
-->
# Windows are not available

```text
cannot load desktop backend
```

Showing a window needs a graphical session and the system's web view: WebKitGTK on Linux, WebView2 on Windows. It does not work over a plain SSH connection.

What to do:

- On Linux, install GTK and WebKitGTK (`webkit2gtk-4.1` or similar).
- If the message mentions `FLYWHEEL_DESKTOP`, Flywheel was built without window support: install a release, or rebuild it with that option.
- Without a screen, serve the page: `flywheel --serve FILE`.

## Messages explained here

- `desktop backend …`
- `native webview failed`
- `desktop callback failed`
- `invalid desktop event`
- `expected desktop.window`
