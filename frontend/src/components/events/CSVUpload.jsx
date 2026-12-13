// Purpose: CSV selection + client validation + upload progress + accepted/rejected summary.
// The backend re-validates everything (file type, size, header, every row) - this is UX feedback only.
// Connects to: eventService.uploadCsv, NetworkEvents page (onUploaded refetches lists).
import { useRef, useState } from 'react';
import eventService from '../../services/eventService.js';
import { apiErrorMessage } from '../../services/api.js';
import Button from '../common/Button.jsx';
import { showToast } from '../../utils/toast.js';

const MAX_BYTES = 10 * 1024 * 1024; // mirrors the backend MAX_UPLOAD_SIZE default; backend enforces the real limit

export function validateCsvFile(file) {
  if (!file) return 'Please choose a CSV file first.';
  if (!file.name.toLowerCase().endsWith('.csv')) return 'Only .csv files are allowed.';
  if (file.size === 0) return 'The selected file is empty.';
  if (file.size > MAX_BYTES) return 'File is too large (maximum 10 MB).';
  return null;
}

export default function CSVUpload({ onUploaded }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const inputRef = useRef(null);

  const handleFile = (event) => {
    const selected = event.target.files?.[0] || null;
    setResult(null);
    const validationError = selected ? validateCsvFile(selected) : null;
    setFile(selected);
    setError(validationError);
  };

  const handleUpload = async () => {
    const validationError = validateCsvFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setUploading(true);
    setProgress(0);
    try {
      const summary = await eventService.uploadCsv(file, setProgress);
      setResult(summary);
      showToast(
        `Upload complete: ${summary.validRows} accepted, ${summary.rejectedRows} rejected.`,
        'success',
      );
      if (inputRef.current) inputRef.current.value = '';
      setFile(null);
      onUploaded?.(summary);
    } catch (err) {
      setError(apiErrorMessage(err, 'Upload failed. Check the CSV columns against the dataset schema.'));
    } finally {
      setUploading(false);
      setProgress(null);
    }
  };

  return (
    <div>
      <label className="form-label" htmlFor="csv-file">Network traffic CSV</label>
      <div className="d-flex flex-wrap gap-2 align-items-center">
        <input
          ref={inputRef}
          id="csv-file"
          type="file"
          accept=".csv,text/csv"
          className="form-control"
          style={{ maxWidth: 420 }}
          onChange={handleFile}
          disabled={uploading}
        />
        <Button onClick={handleUpload} loading={uploading} disabled={!file || !!error}>
          Upload CSV
        </Button>
      </div>
      <div className="form-text">
        Required columns come from the trained model schema (see docs). Valid rows are stored even if
        analysis is run later; rejected rows are reported below.
      </div>
      {file && !error && <div className="mt-2 small">Selected: {file.name}</div>}
      {error && (
        <div className="alert alert-danger mt-3 mb-0" role="alert">{error}</div>
      )}
      {progress !== null && (
        <div className="progress mt-3" role="progressbar" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100">
          <div className="progress-bar" style={{ width: `${progress}%` }}>{progress}%</div>
        </div>
      )}
      {result && (
        <div className="alert alert-success mt-3 mb-0" role="status">
          <div>
            <strong>Upload summary:</strong> {result.validRows} accepted, {result.rejectedRows} rejected out of {result.totalRows} rows.
          </div>
          {result.rejectionReasons?.length > 0 && (
            <ul className="mb-0 mt-2">
              {result.rejectionReasons.map((reason, index) => (
                <li key={index}>{reason}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
