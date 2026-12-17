# PayFlow OCR assets
Public OCR runtime only. Do not commit any payroll records, tax documents, PDFs, OCR results or credentials.

- Tesseract.js 6.0.1: https://github.com/naptha/tesseract.js
- Tesseract.js Core (non-SIMD LSTM build) 6.1.2: https://github.com/naptha/tesseract.js-core
- English and Hindi integer LSTM data: npm @tesseract.js-data/eng and @tesseract.js-data/hin, version 1.0.0, 4.0.0_best_int (from Tesseract training data).
- Upstream model reference and Apache 2.0 license: https://github.com/tesseract-ocr/tessdata_best

Deployment serves these public static assets from the same origin. Uploaded PDFs and recognized text stay in the browser.
