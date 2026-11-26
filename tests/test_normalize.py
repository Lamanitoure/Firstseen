"""Tests for URL link normalization."""

from engine.normalize import normalize_url


def test_strips_www_query_fragment_and_whitespace() -> None:
    """Trim whitespace, strip www, query, fragment, and trailing slash."""
    assert normalize_url("  https://www.example.com/a/b/?x=1#y ") == "example.com/a/b"


def test_lowercases_host_keeps_path_case() -> None:
    """Lowercase host while preserving path case."""
    assert (
        normalize_url("https://www.TikTok.com/@User/video/123?is_from_webapp=1#x")
        == "tiktok.com/@User/video/123"
    )


def test_http_and_no_path() -> None:
    """Ignore scheme and handle host with no path."""
    assert normalize_url("http://EXAMPLE.com") == "example.com"


def test_no_scheme() -> None:
    """Prepend scheme when missing and drop trailing slash."""
    assert normalize_url("example.com/a/") == "example.com/a"


def test_root_path_only() -> None:
    """Drop trailing slash on root path."""
    assert normalize_url("https://example.com/") == "example.com"


def test_not_a_link() -> None:
    """Return None for invalid, whitespace-containing, or dotless inputs."""
    assert normalize_url("not a url") is None
    assert normalize_url("hello") is None
    assert normalize_url("") is None
