from __future__ import annotations

import pytest
from citecraft.engine import STYLE_REGISTRY, citation_warnings, reference_to_csl, render
from citecraft.models import (
    CitationItemRequest,
    Contributor,
    Reference,
    RenderRequest,
)


def test_apa_journal_in_text_and_bibliography(journal_reference: Reference) -> None:
    result = render(RenderRequest(references=[journal_reference], style="apa"))

    assert result["citations"] == ["(Rahman, 2024)"]
    assert "Rahman, A. (2024)." in result["bibliography"][0]
    assert "Journal of Policy Studies" in result["bibliography"][0]
    assert "10.1234/example.2024.1" in result["bibliography"][0]


def test_personal_authors_page_locator_and_citation_group(
    journal_reference: Reference, book_reference: Reference
) -> None:
    request = RenderRequest(
        references=[journal_reference, book_reference],
        style="apa",
        citation_sequence=[
            [CitationItemRequest(reference_id="journal-1", locator_label="page", locator="27")],
            [
                CitationItemRequest(reference_id="journal-1"),
                CitationItemRequest(reference_id="book-1"),
            ],
        ],
    )

    result = render(request)

    assert result["citations"][0] == "(Rahman, 2024, p. 27)"
    assert "Rahman, 2024" in result["citations"][1]
    assert "Nguyen & O'Connor, 2022" in result["citations"][1]


def test_narrative_author_date_adapter(journal_reference: Reference) -> None:
    request = RenderRequest(
        references=[journal_reference],
        style="apa",
        citation_sequence=[[CitationItemRequest(reference_id="journal-1", mode="narrative")]],
    )

    assert render(request)["citations"] == ["Rahman (2024)"]


def test_chicago_full_note_and_repeat_short_title(journal_reference: Reference) -> None:
    request = RenderRequest(
        references=[journal_reference],
        style="chicago-notes",
        citation_sequence=[
            [CitationItemRequest(reference_id="journal-1", mode="note")],
            [
                CitationItemRequest(
                    reference_id="journal-1", mode="note", locator_label="page", locator="27"
                )
            ],
        ],
    )

    result = render(request)

    assert "Evidence and Public Policy" in result["citations"][0]
    assert result["citations"][1] == "Rahman, Evidence and Public Policy, 27."


def test_numeric_style_numbers_by_first_citation(
    journal_reference: Reference, book_reference: Reference
) -> None:
    request = RenderRequest(
        references=[journal_reference, book_reference],
        style="ieee",
        citation_sequence=[
            [CitationItemRequest(reference_id="book-1")],
            [CitationItemRequest(reference_id="journal-1")],
        ],
    )

    result = render(request)

    assert result["citations"] == ["[1]", "[2]"]
    assert result["bibliography"][0].startswith("[1] ")
    assert "Research Methods" in result["bibliography"][0]


def test_corporate_author_adapter_preserves_name(journal_reference: Reference) -> None:
    corporate = journal_reference.model_copy(
        update={
            "id": "corporate-1",
            "authors": [Contributor(literal="World Research Group")],
        }
    )

    result = render(RenderRequest(references=[corporate], style="apa"))

    assert result["citations"] == ["(World Research Group, 2024)"]
    assert "World Research Group. (2024)." in result["bibliography"][0]
    assert reference_to_csl(corporate)["author"] == [{"family": "World Research Group"}]


def test_unicode_literal_name_is_not_lost(journal_reference: Reference) -> None:
    unicode_reference = journal_reference.model_copy(
        update={
            "id": "unicode-1",
            "authors": [Contributor(literal="মীরা দাস")],
            "title": "বাংলা ভাষা ও প্রযুক্তি",
        }
    )

    result = render(RenderRequest(references=[unicode_reference], style="apa"))

    assert result["citations"] == ["(মীরা দাস, 2024)"]
    assert result["bibliography"][0].startswith("মীরা দাস. (2024).")
    assert "বাংলা ভাষা ও প্রযুক্তি" in result["bibliography"][0]


@pytest.mark.parametrize(
    ("style", "start"),
    [
        ("apa", "সেন, সুকুমার. (1999)."),
        ("mla", "সেন, সুকুমার. বাংলা"),
        ("chicago-author-date", "সেন, সুকুমার. 1999."),
        ("chicago-notes", "সেন, সুকুমার. বাংলা"),
        ("ieee", "[1] সুকুমার সেন, বাংলা"),
        ("vancouver", "1. সেন সুকুমার. বাংলা"),
    ],
)
def test_given_name_without_capitals_is_written_in_full(
    book_reference: Reference, style: str, start: str
) -> None:
    bengali = book_reference.model_copy(
        update={
            "authors": [Contributor(family="সেন", given="সুকুমার")],
            "title": "বাংলা সাহিত্যের ইতিহাস",
            "publication_date": "1999",
            "year": 1999,
        }
    )

    result = render(RenderRequest(references=[bengali], style=style))

    assert result["bibliography"][0].startswith(start)


@pytest.mark.parametrize(
    ("given", "expected"),
    [("Jean-Luc", "J.-L."), ("J. R. R.", "J. R. R."), ("Ludwig van", "L. van."), ("bell", "bell.")],
)
def test_initials_leave_no_stray_full_stops(
    book_reference: Reference, given: str, expected: str
) -> None:
    person = book_reference.model_copy(
        update={"authors": [Contributor(family="Hooks", given=given)]}
    )

    entry = render(RenderRequest(references=[person], style="apa"))["bibliography"][0]

    assert entry.startswith(f"Hooks, {expected} (")


@pytest.mark.parametrize("source_type", ["report", "thesis"])
@pytest.mark.parametrize("style", list(STYLE_REGISTRY))
def test_institution_is_printed(source_type: str, style: str) -> None:
    reference = Reference(
        id="r1",
        source_type=source_type,
        title="Employee Retention in Finland",
        authors=[Contributor(family="Khan", given="Samira")],
        publication_date="2023",
        institution="Åbo Akademi University",
        number="12" if source_type == "report" else None,
    )

    entry = render(RenderRequest(references=[reference], style=style))["bibliography"][0]

    assert entry.count("Åbo Akademi University") == 1
    assert ". ." not in entry
    with_publisher = reference.model_copy(update={"publisher": "Local Press"})
    entry = render(RenderRequest(references=[with_publisher], style=style))["bibliography"][0]
    assert "Local Press" in entry and "Åbo Akademi University" not in entry


def test_same_author_year_collision_is_warned_not_disambiguated(
    journal_reference: Reference,
) -> None:
    second = journal_reference.model_copy(
        update={"id": "journal-2", "title": "Different policy evidence"}
    )

    result = render(RenderRequest(references=[journal_reference, second], style="apa"))

    assert "(Rahman, 2024)" in result["citations"][0]
    assert any(
        "does not add year suffixes" in warning for warning in result["warnings"]["journal-1"]
    )
    assert any(
        "does not add year suffixes" in warning for warning in result["warnings"]["journal-2"]
    )


def test_required_source_warnings_are_explicit() -> None:
    webpage = Reference(source_type="webpage", title="Research page")

    warnings = citation_warnings(webpage)

    assert any("No author" in warning for warning in warnings)
    assert any("No publication date" in warning for warning in warnings)
    assert any("URL is missing" in warning for warning in warnings)


def _plain_book(title: str, family: str, year: int) -> Reference:
    return Reference(
        source_type="book",
        title=title,
        publisher="Test Press",
        year=year,
        authors=[Contributor(given="A", family=family)],
    )


def test_missing_author_and_editor_never_print_none() -> None:
    webpage = Reference(source_type="webpage", title="Research page", url="https://example.org/p")
    book = _plain_book("A book", "Zed", 2019)

    for style in ("apa", "mla", "chicago-author-date", "chicago-notes", "ieee", "vancouver"):
        result = render(RenderRequest(references=[webpage, book], style=style))
        for entry in result["bibliography"] + result["citations"]:
            assert "None" not in entry, (style, entry)


def test_csl_item_omits_empty_name_lists() -> None:
    webpage = Reference(source_type="webpage", title="Research page")

    item = reference_to_csl(webpage)

    assert "author" not in item
    assert "editor" not in item


def test_author_date_bibliography_is_alphabetical() -> None:
    references = [
        _plain_book("Zed book", "Zed", 2019),
        _plain_book("Adams book", "Adams", 2018),
        _plain_book("Miller book", "Miller", 2020),
    ]

    for style in ("apa", "mla", "chicago-author-date"):
        result = render(RenderRequest(references=references, style=style))
        order = [entry.split(",")[0] for entry in result["bibliography"]]
        assert order == ["Adams", "Miller", "Zed"], (style, result["bibliography"])


def test_numeric_bibliography_keeps_citation_order() -> None:
    references = [_plain_book("Zed book", "Zed", 2019), _plain_book("Adams book", "Adams", 2018)]

    result = render(RenderRequest(references=references, style="ieee"))

    assert "Zed" in result["bibliography"][0]
    assert "Adams" in result["bibliography"][1]
