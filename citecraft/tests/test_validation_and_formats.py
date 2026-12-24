from __future__ import annotations

import json
from typing import Any

import pytest
from citecraft.formats import FormatError, export_references, import_references
from citecraft.models import ExportRequest, Reference
from pydantic import ValidationError


def test_rejects_impossible_partial_dates() -> None:
    with pytest.raises(ValidationError):
        Reference(source_type="book", title="A book", publication_date="2024-02-30")


def test_rejects_invalid_doi_and_check_digits() -> None:
    with pytest.raises(ValidationError):
        Reference(source_type="book", title="A book", doi="https://example.org/fake")
    with pytest.raises(ValidationError):
        Reference(source_type="book", title="A book", isbn="9780306406158")


@pytest.mark.parametrize(
    ("format_name", "payload"),
    [
        (
            "citecraft-json",
            '{"schema_version":1,"references":[{"source_type":"book","title":"A book","year":2024}]}',
        ),
        (
            "csl-json",
            '[{"id":"csl-1","type":"book","title":"A book","issued":{"date-parts":[[2024]]}}]',
        ),
        (
            "ris",
            "TY  - BOOK\nTI  - A book\nPY  - 2024\nER  - ",
        ),
        (
            "bibtex",
            "@book{key, title={A book}, year={2024}}",
        ),
        (
            "csv",
            "source_type,title,year\nbook,A book,2024\n",
        ),
    ],
)
def test_supported_import_formats(format_name: str, payload: str) -> None:
    imported = import_references(format_name, payload)

    assert len(imported.references) == 1
    assert imported.references[0]["title"] == "A book"
    assert imported.references[0]["year"] == 2024
    assert imported.to_correct == []
    assert imported.skipped == []


@pytest.mark.parametrize(
    ("format_name", "payload", "message"),
    [
        (
            "csv",
            "source_type,title,year\nbook,Clean rivers,20xx\n",
            'Could not import "Clean rivers" (year): Input should be a valid integer',
        ),
        ("ris", "TY  - BOOK\nPY  - 2024\nER  -", "Could not import entry 1 (title): "),
        ("citecraft-json", '{"schema_version": 1, "references": [5]}', "Could not import entry 1"),
    ],
)
def test_import_names_the_entry_and_field_that_is_wrong(
    format_name: str, payload: str, message: str
) -> None:
    with pytest.raises(FormatError) as error:
        import_references(format_name, payload)

    assert str(error.value).startswith(message)
    assert "pydantic" not in str(error.value)


def test_import_keeps_an_entry_with_a_wrong_value_for_correction() -> None:
    imported = import_references(
        "bibtex",
        "@article{a, title={Clean rivers}, year={2024}}\n"
        "@article{b, title={Water rules}, year={in press}, issn={20247-1}}\n"
        "@article{c, year={2024}}",
    )

    assert [record["title"] for record in imported.references] == ["Clean rivers", "Water rules"]
    assert imported.to_correct == [1]
    assert imported.references[1]["issn"] == "20247-1"
    assert imported.references[1]["publication_date"] == "in press"
    assert imported.references[1]["year"] is None
    assert imported.skipped == ["entry 3 (no title)"]
    Reference.model_validate(imported.references[0])
    with pytest.raises(ValidationError):
        Reference.model_validate(imported.references[1])


def test_import_keeps_a_name_that_needs_a_correction() -> None:
    names = [{"family": "Khan", "given": "Samira"}, {"family": "", "given": None}]
    content = {"schema_version": 1, "references": [_row(authors=names)]}

    imported = import_references("citecraft-json", json.dumps(content))

    assert imported.to_correct == [0]
    assert imported.references[0]["authors"] == names
    assert imported.references[0]["editors"] == []


@pytest.mark.parametrize(
    ("wrong", "left_out"),
    [
        ({"authors": "Khan, Samira"}, "check authors"),
        ({"editors": [5]}, "check editors"),
        ({"authors": 5}, "check authors"),
        ({"authors": [{"family": "Khan"}] * 201}, "check authors"),
        ({"year": "soon"}, "check year"),
        ({"id": "x" * 81}, "check id"),
        ({"source_type": "poem"}, "check source type"),
        ({"abstract": "x" * 20_001}, "check abstract"),
        ({"pages": 12.5}, "check pages"),
        ({"colour": "blue"}, "check colour"),
        ({"year": 2020, "publication_date": "2024"}, "check date"),
    ],
)
def test_import_leaves_out_an_entry_the_page_could_not_correct(
    wrong: dict[str, Any], left_out: str
) -> None:
    content = {"schema_version": 1, "references": [_row(title="A book"), _row(**wrong), 5]}

    imported = import_references("citecraft-json", json.dumps(content))

    assert [record["title"] for record in imported.references] == ["A book"]
    assert imported.to_correct == []
    assert imported.skipped == [f'"Clean rivers" ({left_out})', "entry 3 (not a reference)"]


def _row(**values: Any) -> dict[str, Any]:
    return {"source_type": "book", "title": "Clean rivers", **values}


def test_citecraft_json_round_trip(book_reference: Reference) -> None:
    exported = export_references(
        ExportRequest(references=[book_reference], format="citecraft-json")
    )
    imported = import_references("citecraft-json", exported.content)

    assert imported.references == [book_reference.model_dump(mode="json")]


@pytest.mark.parametrize(
    "format_name",
    ["csl-json", "bibtex", "ris", "csv", "plain-text", "markdown", "html", "docx"],
)
def test_supported_exports_return_content(book_reference: Reference, format_name: str) -> None:
    request = ExportRequest.model_validate({"references": [book_reference], "format": format_name})
    exported = export_references(request)

    assert exported.content
    assert exported.filename
    assert exported.content_type
