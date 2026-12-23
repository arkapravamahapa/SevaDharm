import csv
import io
import json
import math
import os
import re
import shutil
from html.parser import HTMLParser
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, UploadFile, status


_FIELD_ALIASES = {
    "name": {"test", "test name", "parameter", "parameter name", "analyte", "investigation", "biomarker", "component", "name"},
    "value": {"result", "result value", "value", "observed value", "reading", "patient result", "reported value"},
    "unit": {"unit", "units", "result unit"},
    "referenceRange": {"reference range", "ref range", "reference interval", "biological reference interval", "normal range", "range", "ref"},
    "status": {"status", "result status", "flag", "result flag", "interpretation"},
}
_NUMBER = r"[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:[eE][+-]?\d+)?"
_NUMBER_RE = re.compile(_NUMBER)
_QUALITATIVE_VALUES = (
    "non-reactive", "non reactive", "not detected", "negative", "positive",
    "reactive", "trace", "absent", "present", "detected", "indeterminate",
)


def _clean(value: Any) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def _header(value: Any) -> str:
    return re.sub(r"[^a-z0-9]+", " ", _clean(value).lower()).strip()


def _header_indexes(cells: List[str]) -> Dict[str, int]:
    indexes: Dict[str, int] = {}
    for index, cell in enumerate(cells):
        normalized = _header(cell)
        for field, aliases in _FIELD_ALIASES.items():
            if normalized in aliases and field not in indexes:
                indexes[field] = index
    return indexes if "name" in indexes and "value" in indexes else {}


def _normalize_status(value: Any) -> Optional[str]:
    normalized = _clean(value).lower().strip(" .*!()[]")
    return {
        "normal": "Normal",
        "within range": "Normal",
        "in range": "Normal",
        "n": "Normal",
        "low": "Low",
        "l": "Low",
        "high": "High",
        "h": "High",
        "borderline": "Borderline",
        "unknown": "Unknown",
    }.get(normalized)


def _range_status(value: float, reference_range: str) -> Optional[str]:
    text = reference_range.strip()
    labeled_ranges = list(
        re.finditer(r"\b(Normal|Low|High|Borderline)\b\s*(?:[:=]\s*)?([^;|]+)", text, re.IGNORECASE)
    )
    if labeled_ranges:
        for match in labeled_ranges:
            declared_status = match.group(1).title()
            if _range_status(value, match.group(2)) == "Normal":
                return declared_status
        return "Unknown"
    comparison = re.match(rf"^\s*(<=|>=|<|>|≤|≥)\s*({_NUMBER})\s*$", text)
    if comparison:
        operator, raw_limit = comparison.groups()
        limit = float(raw_limit.replace(",", ""))
        if operator in ("<", "≤"):
            return "Normal" if value < limit or (operator == "≤" and value == limit) else "High"
        return "Normal" if value > limit or (operator == "≥" and value == limit) else "Low"

    interval = re.search(rf"({_NUMBER})\s*(?:-|–|—|to)\s*({_NUMBER})", text, re.IGNORECASE)
    if interval:
        low, high = (float(part.replace(",", "")) for part in interval.groups())
        if low > high:
            low, high = high, low
        if value < low:
            return "Low"
        if value > high:
            return "High"
        return "Normal"
    return None


def _make_row(
    name: Any,
    raw_value: Any,
    unit: Any = "",
    reference_range: Any = "",
    raw_status: Any = None,
) -> Optional[Dict[str, str]]:
    clean_name = _clean(name).strip(" :|")
    value_text = _clean(raw_value)
    if not clean_name or not value_text:
        return None

    status_match = re.search(
        r"\b(Normal|Low|High|Borderline|Unknown|H|L)\s*[*!]?\s*$",
        value_text,
        re.IGNORECASE,
    )
    embedded_status = None
    if status_match:
        embedded_status = _normalize_status(status_match.group(1))
        value_text = value_text[:status_match.start()].rstrip(" ,;:-|")

    clean_range = _clean(reference_range)
    if not clean_range:
        explicit_range = re.search(
            r"\b(?:reference|ref)\s*(?:range|interval)?\s*[:=]\s*(.+)$",
            value_text,
            re.IGNORECASE,
        )
        if explicit_range:
            clean_range = explicit_range.group(1).strip(" .;")
            value_text = value_text[:explicit_range.start()].rstrip(" ,;:-|")
    if not clean_range:
        range_match = re.search(
            rf"(?:\(|\[)\s*({_NUMBER}\s*(?:-|–|—|to)\s*{_NUMBER}|(?:<=|>=|<|>|≤|≥)\s*{_NUMBER})\s*(?:\)|\])",
            value_text,
            re.IGNORECASE,
        )
        if not range_match:
            range_match = re.search(
                rf"(?<![\w.])({_NUMBER}\s*(?:-|–|—|to)\s*{_NUMBER}|"
                rf"(?:<=|>=|<|>|≤|≥)\s*{_NUMBER})\s*$",
                value_text,
                re.IGNORECASE,
            )
        if range_match:
            clean_range = range_match.group(1).strip()
            value_text = (value_text[:range_match.start()] + value_text[range_match.end():]).strip()

    measurement = re.match(rf"^\s*([<>≤≥]?\s*{_NUMBER})\s*(.*)$", value_text)
    if measurement:
        clean_value = measurement.group(1).replace(" ", "").replace(",", "")
        inferred_unit = measurement.group(2).strip(" \t,;:|()[]")
    else:
        qualitative = re.match(
            r"^\s*(" + "|".join(re.escape(item) for item in _QUALITATIVE_VALUES) + r")\b(.*)$",
            value_text,
            re.IGNORECASE,
        )
        if qualitative:
            clean_value = qualitative.group(1).strip()
            inferred_unit = qualitative.group(2).strip(" \t,;:|()[]")
        else:
            clean_value = value_text.strip(" \t,;:|()[]")
            inferred_unit = ""

    clean_unit = _clean(unit) or inferred_unit
    result_status = _normalize_status(raw_status) or embedded_status
    if result_status is None:
        number_match = _NUMBER_RE.search(clean_value.replace("−", "-"))
        if number_match and clean_range:
            try:
                number = float(number_match.group(0).replace(",", ""))
                if math.isfinite(number):
                    result_status = _range_status(number, clean_range)
            except ValueError:
                result_status = None
    return {
        "name": clean_name,
        "value": clean_value,
        "unit": clean_unit,
        "referenceRange": clean_range,
        "status": result_status or "Unknown",
    }


def _row_from_mapping(values: Dict[str, Any]) -> Optional[Dict[str, str]]:
    fields: Dict[str, Any] = {}
    for key, value in values.items():
        normalized = _header(key)
        for field, aliases in _FIELD_ALIASES.items():
            if normalized in aliases and field not in fields:
                fields[field] = value
    if "name" not in fields or "value" not in fields:
        return None
    return _make_row(
        fields["name"],
        fields["value"],
        fields.get("unit", ""),
        fields.get("referenceRange", ""),
        fields.get("status"),
    )


def _row_from_cells(cells: List[str], headers: Optional[List[str]] = None) -> Optional[Dict[str, str]]:
    if headers:
        indexes = _header_indexes(headers)
        if indexes:
            values = {
                field: cells[index] if index < len(cells) else ""
                for field, index in indexes.items()
            }
            return _make_row(
                values.get("name"),
                values.get("value"),
                values.get("unit", ""),
                values.get("referenceRange", ""),
                values.get("status"),
            )
    if len(cells) < 2:
        return None
    return _make_row(cells[0], cells[1], *(cells[2:5] + ["", "", ""])[:3])


def _split_cells(line: str) -> List[str]:
    cleaned = line.strip().strip("|")
    if "|" in cleaned:
        return [part.strip() for part in cleaned.split("|")]
    return [part.strip() for part in re.split(r"\t+|\s{2,}", cleaned) if part.strip()]


def _parse_text(text: str) -> List[Dict[str, str]]:
    rows: List[Dict[str, str]] = []
    headers: Optional[List[str]] = None
    for line in text.splitlines():
        if not line.strip():
            headers = None
            continue
        cells = _split_cells(line)
        if _header_indexes(cells):
            headers = cells
            continue
        parsed = _row_from_cells(cells, headers) if headers and len(cells) > 1 else None
        if parsed is None:
            match = re.match(r"^\s*(.+?)\s*[:=]\s*(.+)$", line)
            if match:
                parsed = _make_row(match.group(1), match.group(2))
            elif cells and len(cells) == 1:
                value_match = re.search(
                    rf"(?<![A-Za-z0-9])([<>≤≥]?\s*{_NUMBER}|"
                    + "|".join(re.escape(item) for item in _QUALITATIVE_VALUES)
                    + r")",
                    line,
                    re.IGNORECASE,
                )
                if value_match:
                    name = line[:value_match.start()].strip(" \t,;:-|")
                    parsed = _make_row(name, line[value_match.start():])
        if parsed:
            rows.append(parsed)
    return rows


def _rows_from_json(document: Any) -> List[Dict[str, str]]:
    if isinstance(document, dict):
        row = _row_from_mapping(document)
        if row:
            return [row]
        return [
            row
            for value in document.values()
            for row in _rows_from_json(value)
        ]
    if isinstance(document, list):
        return [row for value in document for row in _rows_from_json(value)]
    return []


class _TextHTMLParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: List[str] = []

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        if tag in {"br", "tr", "p", "div"}:
            self.parts.append("\n")
        elif tag in {"td", "th"}:
            self.parts.append("\t")

    def handle_data(self, data: str) -> None:
        self.parts.append(data)


def _configure_tesseract(pytesseract: Any) -> bool:
    configured = (os.environ.get("TESSERACT_CMD") or "").strip().strip("\"'")
    if configured:
        configured = os.path.expandvars(os.path.expanduser(configured))
        if os.path.isfile(configured):
            pytesseract.pytesseract.tesseract_cmd = configured
            return True
        resolved = shutil.which(configured)
        if resolved:
            pytesseract.pytesseract.tesseract_cmd = resolved
            return True

    discovered = shutil.which("tesseract")
    if discovered:
        pytesseract.pytesseract.tesseract_cmd = discovered
        return True

    defaults = (
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        "/usr/bin/tesseract",
        "/usr/local/bin/tesseract",
    )
    for path in defaults:
        if os.path.isfile(path):
            pytesseract.pytesseract.tesseract_cmd = path
            return True
    return False


def _ocr_image(file_bytes: bytes) -> str:
    try:
        import pytesseract
        from PIL import Image
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Image-only reports require local Pillow, pytesseract, and Tesseract.",
        ) from exc
    if not _configure_tesseract(pytesseract):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Image-only reports require the local Tesseract binary; no OCR service or mock results are used.",
        )
    try:
        with Image.open(io.BytesIO(file_bytes)) as image:
            return pytesseract.image_to_string(image)
    except Exception as exc:
        if type(exc).__name__ == "TesseractNotFoundError":
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="The configured Tesseract binary is unavailable for this image report.",
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Local OCR could not read this image: {exc}",
        ) from exc


def decode_report_bytes(filename: str, content_type: str, file_bytes: bytes) -> List[Dict[str, str]]:
    extension = os.path.splitext(filename.lower())[1]
    if extension in {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff", ".bmp"} or content_type.startswith("image/"):
        text = _ocr_image(file_bytes)
        return _parse_text(text)
    if extension in {".txt", ".text", ".csv"} or content_type in {"text/plain", "text/csv", "application/csv"}:
        try:
            text = file_bytes.decode("utf-8-sig")
        except UnicodeDecodeError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Text and CSV reports must use UTF-8 encoding.",
            ) from exc
        if extension == ".csv" or content_type in {"text/csv", "application/csv"}:
            try:
                table = list(csv.reader(io.StringIO(text)))
            except csv.Error as exc:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    detail=f"Could not read the CSV report: {exc}",
                ) from exc
            if table and _header_indexes(table[0]):
                return [
                    parsed
                    for row in table[1:]
                    if (parsed := _row_from_cells([_clean(cell) for cell in row], table[0]))
                ]
        return _parse_text(text)
    if extension == ".json" or content_type == "application/json":
        try:
            document = json.loads(file_bytes.decode("utf-8-sig"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="JSON report is invalid or is not UTF-8 encoded.",
            ) from exc
        return _rows_from_json(document)
    if extension in {".html", ".htm"} or content_type == "text/html":
        parser = _TextHTMLParser()
        parser.feed(file_bytes.decode("utf-8-sig", errors="replace"))
        return _parse_text("".join(parser.parts))
    raise HTTPException(
        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        detail="Unsupported report format. Upload a text, CSV, JSON, HTML, or image report.",
    )


async def decode_upload(file: UploadFile) -> Dict[str, Any]:
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No file uploaded.")
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    mime_type = file.content_type or "application/octet-stream"
    rows = decode_report_bytes(file.filename, mime_type.lower(), file_bytes)
    counts = {
        result_status: sum(row["status"] == result_status for row in rows)
        for result_status in ("Normal", "Low", "High", "Borderline", "Unknown")
    }
    if rows:
        summary = f"Extracted {len(rows)} laboratory result rows: " + ", ".join(
            f"{count} {result_status}"
            for result_status, count in counts.items()
            if count
        ) + "."
        key_findings = [
            f"{row['name']}: {row['value']}{' ' + row['unit'] if row['unit'] else ''} "
            f"({row['status']}{'; reference: ' + row['referenceRange'] if row['referenceRange'] else ''})"
            for row in rows
            if row["status"] != "Normal"
        ]
        if not key_findings:
            key_findings = [f"All {len(rows)} extracted results were classified as Normal."]
        recommendations = (
            ["Review Low, High, and Borderline results with a qualified healthcare professional using the ranges printed on the report."]
            if counts["Low"] or counts["High"] or counts["Borderline"]
            else ["Review the complete result list with your healthcare professional in the context of your health."]
        )
        if counts["Unknown"]:
            recommendations.append("Confirm Unknown results or missing reference ranges with the reporting laboratory or a healthcare professional.")
        explanation = f"{summary} Statuses use only report-provided flags or reference ranges. This extraction is not a diagnosis."
    else:
        summary = "No laboratory result rows could be identified in the readable document content."
        explanation = "No test rows were inferred or added. Check that the uploaded document contains readable laboratory results."
        key_findings = []
        recommendations = ["Upload a report with clearly labeled test names and results."]
    return {
        "explanation": explanation,
        "summary": summary,
        "keyFindings": key_findings,
        "recommendations": recommendations,
        "labRows": rows,
        "metadata": {"filename": file.filename, "content_type": mime_type},
    }
