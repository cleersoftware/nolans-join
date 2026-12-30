# PyInstaller recipe:  pyinstaller desktop/nolans-join.spec
import sys
from importlib.metadata import PackageNotFoundError
from pathlib import Path

from PyInstaller.utils.hooks import copy_metadata

ROOT = Path(SPECPATH).parent
datas = [(str(ROOT / "public"), "public"), (str(ROOT / "desktop" / "icon.png"), "desktop")]
datas += [(str(ROOT / name), ".") for name in ("LICENSE", "NOTICE.md")] + [(str(ROOT / "desktop" / "PySide6-LICENSE"), "desktop"), (str(ROOT / "warehouse" / "LICENSE"), "warehouse")]
for package in ("pywebview", "bottle", "proxy_tools", "typing_extensions", "QtPy", "pyobjc-core", "pythonnet", "clr_loader", "cffi"):
    try:
        datas += copy_metadata(package)      # the licences of the packages inside the app
    except PackageNotFoundError:             # every system needs different ones
        pass
analysis = Analysis([str(ROOT / "play.py")], datas=datas, excludes=["tkinter", "numpy", "PIL"])
icon = str(ROOT / "desktop" / ("icon.icns" if sys.platform == "darwin" else "icon.ico"))
exe = EXE(PYZ(analysis.pure), analysis.scripts, exclude_binaries=True, name="NolansJoin", console=False, icon=icon)
files = COLLECT(exe, analysis.binaries, analysis.datas, name="NolansJoin")
if sys.platform == "darwin":
    app = BUNDLE(files, name="NolansJoin.app", icon=icon, bundle_identifier="com.cleersoftware.nolansjoin",
                 info_plist={"CFBundleDisplayName": "Nolan's Join", "NSHighResolutionCapable": True})
