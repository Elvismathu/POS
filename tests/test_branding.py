"""Verify the actual server assets and Flet 0.28.3 native icon selection."""
import argparse
from types import SimpleNamespace
from fastapi.testclient import TestClient
from flet_cli.commands.build import Command
from flet_cli.utils.pyproject_toml import load_pyproject_toml
from backend.main import app
from tools.check_branding import ROOT, ASSETS, ICONS, validate_branding


def test_branding_preflight():
    validate_branding()


def test_custom_icons_are_served_instead_of_flet_defaults():
    with TestClient(app) as client:
        landing = client.get("/")
        assert 'href="favicon.png"' in landing.text
        assert 'href="icons/apple-touch-icon-192.png"' in landing.text
        assert 'src="icons/loading-animation.png"' in landing.text
        for name in ICONS:
            response = client.get("/" + name)
            assert response.status_code == 200
            assert response.headers["content-type"].startswith("image/png")
            assert response.content == (ASSETS / name).read_bytes()
        manifest = client.get("/manifest.json").json()
        assert manifest["name"] == "PyChess Studio"
        assert manifest["short_name"] == "PyChess"
        assert manifest["theme_color"] == "#101719"
        assert manifest["background_color"] == "#101719"
        assert {entry["src"] for entry in manifest["icons"]} == {
            "icons/icon-192.png", "icons/icon-512.png",
            "icons/icon-maskable-192.png", "icons/icon-maskable-512.png",
        }


def test_pinned_flet_builder_selects_custom_native_icon(tmp_path):
    # Exercise the real Flet 0.28.3 customize_icons code. Only the Dart
    # subprocess is stubbed: full platform builds run on GitHub Actions.
    command = Command(argparse.ArgumentParser())
    command.package_app_path = ROOT
    command.flutter_dir = tmp_path / "flutter"
    command.flutter_dir.mkdir()
    command.build_dir = tmp_path / "build"
    command.pubspec_path = command.flutter_dir / "pubspec.yaml"
    command.options = SimpleNamespace(android_adaptive_icon_background=None)
    command.get_pyproject = load_pyproject_toml(ROOT)
    command.dart_exe = "dart"
    command.emojis = {"checkmark": "OK"}
    command.update_status = lambda *_args, **_kwargs: None
    invocations = []
    command.run = lambda args, **kwargs: (
        invocations.append((args, kwargs)) or SimpleNamespace(returncode=0)
    )
    original = {
        "flutter_launcher_icons": {
            "image_path": "images/default.png",
            "image_path_ios": "images/default.png",
            "image_path_android": "images/default.png",
            "adaptive_icon_foreground": "images/default.png",
            "windows": {"generate": True, "image_path": "images/default.png"},
            "macos": {"generate": True, "image_path": "images/default.png"},
            "web": {"generate": True, "image_path": "images/default.png"},
        }
    }
    command.save_yaml(command.pubspec_path, original)
    command.save_yaml(str(command.pubspec_path) + ".orig", original)
    command.customize_icons()
    generated = command.load_yaml(command.pubspec_path)["flutter_launcher_icons"]
    assert generated["image_path_android"] == "images/icon.png"
    assert generated["adaptive_icon_foreground"] == "images/icon.png"
    assert generated["adaptive_icon_background"] == "#101719"
    assert generated["windows"]["image_path"] == "images/icon.png"
    assert generated["web"]["image_path"] == "images/icon.png"
    assert (command.flutter_dir / "images/icon.png").read_bytes() == (ASSETS / "icon.png").read_bytes()
    assert len(invocations) == 1 and invocations[0][0][-1] == "flutter_launcher_icons"
