import uuid
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class MalwareScanResult:
    clean: bool
    detail: str


@dataclass(frozen=True)
class OCRResult:
    extracted_text: str
    suggested_resource_type: str
    structured_draft: dict[str, object]


class MalwareScannerProtocol(Protocol):
    async def scan_object(self, object_key: str) -> MalwareScanResult: ...


class OCRProtocol(Protocol):
    async def extract(self, object_key: str, patient_id: uuid.UUID) -> OCRResult: ...


class MockMalwareScanner:
    async def scan_object(self, object_key: str) -> MalwareScanResult:
        if "eicar" in object_key.lower():
            return MalwareScanResult(clean=False, detail="Test malware signature detected")
        return MalwareScanResult(clean=True, detail="clean")


class MockOCRProvider:
    async def extract(self, object_key: str, patient_id: uuid.UUID) -> OCRResult:
        text = f"Extracted clinical summary from {object_key}: BP 122/80 mmHg, Follow-up advised."
        draft: dict[str, object] = {
            "resourceType": "DocumentReference",
            "status": "current",
            "subject": {"reference": f"Patient/{patient_id}"},
            "description": text,
            "content": [{"attachment": {"contentType": "text/plain", "title": object_key}}],
        }
        return OCRResult(
            extracted_text=text,
            suggested_resource_type="DocumentReference",
            structured_draft=draft,
        )


def get_malware_scanner() -> MalwareScannerProtocol:
    return MockMalwareScanner()


def get_ocr_provider() -> OCRProtocol:
    return MockOCRProvider()
