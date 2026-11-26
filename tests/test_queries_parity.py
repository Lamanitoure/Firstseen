"""Parity tests verifying RelateBackend matches ReferenceBackend."""

import pytest

from engine.backends import ReferenceBackend
from engine.build_graph import build
from engine.load import load_trends
from engine.query import GRAPH_SUFFIX, RelateBackend


@pytest.fixture(scope="module")
def trends() -> list[dict]:
    """Return the fixture trend list."""
    return [t for t in load_trends(include_fixtures=True) if t.get("id") == "demo-dance"]


@pytest.fixture(scope="module")
def relate_backend(tmp_path_factory: pytest.TempPathFactory, trends: list[dict]) -> RelateBackend:
    """Build a temporary Relate graph and yield an open RelateBackend."""
    graph_dir = tmp_path_factory.mktemp("graph")
    graph_path = graph_dir / f"parity{GRAPH_SUFFIX}"
    build(graph_path, trends)
    backend = RelateBackend(graph_path)
    try:
        yield backend
    finally:
        backend.close()


@pytest.fixture(scope="module")
def reference_backend(trends: list[dict]) -> ReferenceBackend:
    """Yield a ReferenceBackend initialized with the fixture trends."""
    backend = ReferenceBackend(trends)
    try:
        yield backend
    finally:
        backend.close()


def test_first_seen(
    relate_backend: RelateBackend, reference_backend: ReferenceBackend
) -> None:
    """Relate first_seen matches reference and returns c1."""
    actual = relate_backend.first_seen("demo-dance")
    expected = reference_backend.first_seen("demo-dance")
    assert actual == expected
    assert actual is not None
    assert actual["id"] == "c1"


@pytest.mark.parametrize("country", ["CI", "FR", "NG", "BR"])
def test_path_to_country(
    country: str,
    relate_backend: RelateBackend,
    reference_backend: ReferenceBackend,
) -> None:
    """Relate path_to_country matches reference for CI, FR, NG, and BR."""
    assert relate_backend.path_to_country("demo-dance", country) == (
        reference_backend.path_to_country("demo-dance", country)
    )


def test_conflicting_claims(
    relate_backend: RelateBackend, reference_backend: ReferenceBackend
) -> None:
    """Relate conflicting_claims matches reference and starts with k1."""
    actual = relate_backend.conflicting_claims("demo-dance")
    expected = reference_backend.conflicting_claims("demo-dance")
    assert actual == expected
    assert actual[0]["id"] == "k1"
