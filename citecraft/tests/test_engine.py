from __future__ import annotations

import pytest
from citecraft.engine import STYLE_REGISTRY, citation_warnings, reference_to_csl, render
from citecraft.models import (
    CitationItemRequest,
    Contributor,
    Reference,
    RenderRequest,
    StyleId,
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


@pytest.mark.parametrize(
    ("style", "start"),
    [
        ("apa", "Rahman, A. S."),
        ("mla", "Rahman, Amina S."),
        ("chicago-author-date", "Rahman, Amina S."),
        ("chicago-notes", "Rahman, Amina S."),
        ("ieee", "[1] A. S. Rahman"),
        ("vancouver", "1. Rahman AS."),
    ],
)
def test_first_names_are_written_as_the_style_asks(
    book_reference: Reference, style: StyleId, start: str
) -> None:
    person = book_reference.model_copy(
        update={"authors": [Contributor(family="Rahman", given="Amina S.")]}
    )

    entry = render(RenderRequest(references=[person], style=style))["bibliography"][0]

    assert entry.startswith(start)
    assert ".." not in entry


def test_name_given_as_initials_keeps_its_full_stops(book_reference: Reference) -> None:
    person = book_reference.model_copy(
        update={"authors": [Contributor(family="Tolkien", given="J.R.R.")]}
    )

    entry = render(RenderRequest(references=[person], style="mla"))["bibliography"][0]

    assert entry.startswith("Tolkien, J. R. R. ")


@pytest.mark.parametrize(
    ("style", "title", "expected"),
    [
        ("apa", "Is water safe?", "Is water safe? Journal"),
        ("mla", "Is water safe?", "“Is Water Safe?” Journal"),
        ("chicago-author-date", "Is water safe?", "“Is Water Safe?” Journal"),
        ("chicago-notes", "Is water safe?", "“Is Water Safe?” Journal"),
        ("ieee", "Is water safe?", "“Is water safe?,” Journal"),
        ("vancouver", "Is water safe?", "Is water safe? Journal"),
        ("mla", "Clean rivers", "“Clean Rivers.” Journal"),
        ("chicago-author-date", "Clean rivers", "“Clean Rivers.” Journal"),
        ("chicago-notes", "Clean rivers", "“Clean Rivers.” Journal"),
        ("ieee", "Clean rivers", "“Clean rivers,” Journal"),
    ],
)
def test_punctuation_after_an_article_title(
    journal_reference: Reference, style: StyleId, title: str, expected: str
) -> None:
    article = journal_reference.model_copy(
        update={"title": title, "subtitle": None, "journal_title": "Journal of Rivers"}
    )

    entry = render(RenderRequest(references=[article], style=style))["bibliography"][0]

    assert expected in entry


def test_first_chicago_note_has_the_comma_inside_the_quotation_mark(
    journal_reference: Reference,
) -> None:
    article = journal_reference.model_copy(update={"title": "Clean rivers", "subtitle": None})

    note = render(RenderRequest(references=[article], style="chicago-notes"))["citations"][0]

    assert "“Clean Rivers,” " in note


@pytest.mark.parametrize(
    ("volume", "pages", "end"),
    [("3", "10-20", "2020;3:10–20."), (None, "10-20", "2020:10–20."), (None, None, "2020.")],
)
def test_vancouver_article_without_a_volume(
    volume: str | None, pages: str | None, end: str
) -> None:
    article = Reference(
        source_type="article-journal",
        title="Clean rivers",
        journal_title="Journal of Rivers",
        year=2020,
        volume=volume,
        pages=pages,
    )

    entry = render(RenderRequest(references=[article], style="vancouver"))["bibliography"][0]

    assert entry.endswith(f"Journal of Rivers. {end}")


@pytest.mark.parametrize(
    ("accessed", "printed"), [("2021-02-03", "2021 Feb 3"), ("2021-02", "2021 Feb")]
)
def test_vancouver_visit_date_has_spaces(accessed: str, printed: str) -> None:
    page = Reference(
        source_type="webpage",
        title="Clean rivers",
        url="https://example.org/a;.b",
        accessed_date=accessed,
    )

    entry = render(RenderRequest(references=[page], style="vancouver"))["bibliography"][0]

    assert f"[cited {printed}]" in entry
    assert "https://example.org/a;.b" in entry


@pytest.mark.parametrize(
    ("style", "expected"),
    [
        ("apa", "Clean rivers. (2020). Journal of Rivers, 3, 10–20."),
        ("mla", "“Clean Rivers.” Journal of Rivers, vol. 3, 2020, pp. 10–20."),
        ("chicago-author-date", "“Clean Rivers.” 2020. Journal of Rivers 3 (2020): 10–20."),
        ("chicago-notes", "“Clean Rivers.” Journal of Rivers 3 (2020): 10–20."),
        ("ieee", "[1] “Clean rivers,” Journal of Rivers, vol. 3, pp. 10–20, 2020."),
        ("vancouver", "1. Clean rivers. Journal of Rivers. 2020;3:10–20."),
    ],
)
def test_article_without_an_author_prints_its_title_once(style: StyleId, expected: str) -> None:
    article = Reference(
        source_type="article-journal",
        title="Clean rivers",
        journal_title="Journal of Rivers",
        year=2020,
        volume="3",
        pages="10--20",
    )

    assert render(RenderRequest(references=[article], style=style))["bibliography"] == [expected]


@pytest.mark.parametrize(
    ("style", "expected"),
    [
        ("apa", "Roy, N. (ed.). (2020). Clean rivers. Test Press."),
        ("mla", "Roy, Nila, editor. Clean Rivers. Test Press, 2020."),
        ("chicago-author-date", "Roy, Nila, ed. 2020. Clean Rivers. Test Press."),
        ("chicago-notes", "Roy, Nila, ed. Clean Rivers. Test Press, 2020."),
        ("ieee", "[1] N. Roy, Ed., Clean rivers. Test Press, 2020."),
        ("vancouver", "1. Roy N, editor. Clean rivers. Test Press; 2020."),
    ],
)
def test_edited_book_prints_its_editor_once(style: StyleId, expected: str) -> None:
    book = Reference(
        source_type="book",
        title="Clean rivers",
        publisher="Test Press",
        year=2020,
        editors=[Contributor(family="Roy", given="Nila")],
    )

    assert render(RenderRequest(references=[book], style=style))["bibliography"] == [expected]


@pytest.mark.parametrize("style", list(STYLE_REGISTRY))
def test_a_missing_author_does_not_change_the_next_source(
    book_reference: Reference, style: StyleId
) -> None:
    editors = [Contributor(family="Adams", given="Nila")]
    edited = Reference(source_type="book", title="Clean rivers", year=2020, editors=editors)
    signed = book_reference.model_copy(update={"editors": editors})

    alone = render(RenderRequest(references=[signed], style=style))["bibliography"][0]
    second = render(RenderRequest(references=[edited, signed], style=style))["bibliography"][1]

    assert second.removeprefix("[2] ").removeprefix("2. ") == (
        alone.removeprefix("[1] ").removeprefix("1. ")
    )


def test_apa_chapter_keeps_the_short_editor_label(book_reference: Reference) -> None:
    chapter = book_reference.model_copy(
        update={
            "source_type": "chapter",
            "book_title": "Safe water",
            "editors": [Contributor(family="Roy", given="Nila")],
        }
    )

    entry = render(RenderRequest(references=[chapter], style="apa"))["bibliography"][0]

    assert "In N. Roy (ed.), Safe water" in entry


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
