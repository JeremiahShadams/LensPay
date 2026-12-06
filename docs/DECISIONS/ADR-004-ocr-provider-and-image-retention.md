# ADR-004: OCR provider and image retention

## Context

LensPay accepts photographed invoices and needs OCR/document extraction with field-level confidence. OCR output is untrusted observation, not payment authority. A vision provider must be chosen based on installation, privacy, cost, latency, and quality on representative invoices. Uploaded images must be stored privately and retained per a documented policy.

## Options

1. **Local OCR engine** (e.g., Tesseract via a worker adapter) — no API key, no data leaves the machine, good for development.
2. **Multimodal vision provider** (external API) — potentially higher quality but sends image data to a third party, requiring a data-processing/privacy decision.
3. **Pluggable `DocumentExtractor` interface** with local OCR as the initial implementation and an optional multimodal adapter behind the same interface.

## Decision

Adopt option 3: a `DocumentExtractor` interface with a normalized response (value, confidence, method, source evidence, unresolved fields). Local OCR is the initial implementation; an optional multimodal provider can be added later without rewriting the domain workflow. QR decoding is independent of OCR and handled by a maintained browser QR decoder.

## Trade-offs

- (+) Provider can be swapped without changing capture/verification/policy flows.
- (+) Local OCR avoids sending invoice images to external providers during development.
- (-) Local OCR quality varies with image quality, language, and layout; user correction is part of MVP.
- (-) External provider requires explicit privacy review before any real document is uploaded.

## Consequences

- Extracted fields carry provenance and confidence; confidence is a model estimate unless calibrated.
- Extracted wallet addresses are never trusted payment destinations by themselves.
- Images are stored privately, never exposed through a public static directory.
- Raw images are not retained indefinitely by default; retention/deletion rules are documented.
- Prompt injection embedded in documents cannot change system instructions or expand agent tools.
