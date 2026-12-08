import shutil
import subprocess
import tempfile
from threading import Thread

from gi.repository import GLib, Gtk, WebKit2


def _sync_web_background(view):
    # Match the gallery canvas while WebKit is still loading the page.
    style = view.get_style_context()
    found, color = style.lookup_color("theme_bg_color")
    if not found:
        color = style.get_color(Gtk.StateFlags.NORMAL)
    dark_color = 0.2126 * color.red + 0.7152 * color.green + 0.0722 * color.blue < 0.5
    dark_theme = dark_color if found else not dark_color

    background = view.get_background_color()
    background.parse("#000000" if dark_theme else "#ffffff")
    view.set_background_color(background)


def show_window(window, url):
    settings = WebKit2.Settings()
    chrome = shutil.which("google-chrome") or shutil.which("chromium")
    if chrome and settings.get_hardware_acceleration_policy() == WebKit2.HardwareAccelerationPolicy.NEVER:
        # On systems without accelerated WebKit compositing, use a dedicated app window.
        # Its lifetime and cookies are independent of the user's browsing session.
        with tempfile.TemporaryDirectory(prefix="photo-library-") as profile:
            try:
                process = subprocess.Popen([
                    chrome, f"--app={url}", f"--user-data-dir={profile}", "--window-size=1160,780",
                    "--no-first-run", "--no-default-browser-check", "--disable-background-mode",
                    "--disable-features=Translate",
                ])
            except OSError:
                process = None
            if process:
                def closed():
                    process.wait()
                    GLib.idle_add(Gtk.main_quit)
                Thread(target=closed, daemon=True).start()
                Gtk.main()
                if process.returncode == 0:
                    return

    web = WebKit2.WebView()
    web.connect("notify::title", lambda view, _: window.set_title(view.get_title() or "Photo Library"))
    window.add(web)
    web.connect("style-updated", _sync_web_background)
    _sync_web_background(web)
    web.load_uri(url)
    window.connect("destroy", Gtk.main_quit)
    window.show_all()
    Gtk.main()
