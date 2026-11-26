"""Tests for URL normalization."""

from engine.normalize import normalize_url


def test_strips_www_query_fragment_and_whitespace() -> None:
    """Strips whitespace, www., query string, fragment, and trailing slash."""
    assert normalize_url("  https://www.example.com/a/b/?x=1#y ") == "example.com/a/b"


def test_lowercases_host_keeps_path_case() -> None:
    """Lowercases host while preserving path case."""
    assert (
        normalize_url("https://www.TikTok.com/@User/video/123?is_from_webapp=1#x")
        == "tiktok.com/@User/video/123"
    )


def test_http_and_no_path() -> None:
    """Normalizes http scheme and host without path."""
    assert normalize_url("http://EXAMPLE.com") == "example.com"


def test_no_scheme() -> None:
    """Accepts links without a scheme and drops trailing slash."""
    assert normalize_url("example.com/a/") == "example.com/a"


def test_root_path_only() -> None:
    """Drops trailing root slash."""
    assert normalize_url("https://example.com/") == "example.com"


def test_not_a_link() -> None:
    """Returns None for invalid inputs."""
    for raw in ("not a url", "hello", ""):
        assert normalize_url(raw) is None
