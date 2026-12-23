import io

import pytest
from fastapi import HTTPException
from PIL import Image

from app.report_decoder import decode_report_bytes


def test_csv_decoder_returns_every_row_with_units_ranges_and_statuses():
    report = (
        "Test,Result,Unit,Reference Range,Status\n"
        "Hemoglobin,14.0,g/dL,12-16,\n"
        "Glucose,7.2,mmol/L,3.9-5.5,\n"
        "Ferritin,8.0,ng/mL,15-150,\n"
        "Cholesterol,220,mg/dL,200-239,Borderline\n"
    ).encode()

    rows = decode_report_bytes("lab.csv", "text/csv", report)

    assert [row["name"] for row in rows] == [
        "Hemoglobin",
        "Glucose",
        "Ferritin",
        "Cholesterol",
    ]
    assert [row["status"] for row in rows] == [
        "Normal",
        "High",
        "Low",
        "Borderline",
    ]
    assert rows[1]["unit"] == "mmol/L"
    assert rows[1]["referenceRange"] == "3.9-5.5"


def test_image_decoder_returns_422_when_tesseract_binary_is_missing(monkeypatch, tmp_path):
    image = Image.new("RGB", (4, 4), "white")
    image_bytes = io.BytesIO()
    image.save(image_bytes, format="PNG")

    monkeypatch.setenv("TESSERACT_CMD", str(tmp_path / "missing-tesseract"))
    monkeypatch.setattr("app.report_decoder.shutil.which", lambda _: None)
    monkeypatch.setattr("app.report_decoder.os.path.isfile", lambda _: False)

    with pytest.raises(HTTPException) as error:
        decode_report_bytes("scan.png", "image/png", image_bytes.getvalue())

    assert error.value.status_code == 422
    assert "Tesseract" in error.value.detail
