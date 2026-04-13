try:
    from importlib.metadata import version
    __version__ = version("med-dosing-app")
except Exception:
    __version__ = "0.1.0"
