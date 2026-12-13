// Purpose: Frontend tests for CSV upload validation and the incident creation form.
// Connects to: components/events/CSVUpload.jsx, components/incidents/IncidentForm.jsx.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import CSVUpload, { validateCsvFile } from '../components/events/CSVUpload.jsx';
import IncidentForm from '../components/incidents/IncidentForm.jsx';

function fileWith(name, type = 'text/csv', size = 128) {
  const file = new File(['a,b,c'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('CSV upload validation', () => {
  it('validateCsvFile rejects non-CSV, empty and oversized files', () => {
    expect(validateCsvFile(null)).toMatch(/choose a CSV/i);
    expect(validateCsvFile(fileWith('data.txt', 'text/plain'))).toMatch(/only .csv/i);
    expect(validateCsvFile(fileWith('empty.csv', 'text/csv', 0))).toMatch(/empty/i);
    expect(validateCsvFile(fileWith('big.csv', 'text/csv', 11 * 1024 * 1024))).toMatch(/too large/i);
    expect(validateCsvFile(fileWith('events.csv'))).toBeNull();
  });

  it('shows an error when a .txt file is selected and disables upload', async () => {
    // const user = userEvent.setup();
    const user = userEvent.setup({ applyAccept: false });
    render(<CSVUpload onUploaded={vi.fn()} />);
    const input = screen.getByLabelText(/network traffic csv/i);
    await user.upload(input, fileWith('notes.txt', 'text/plain'));
    expect(await screen.findByText(/only .csv files are allowed/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /upload csv/i })).toBeDisabled();
  });
});

describe('IncidentForm validation', () => {
  it('blocks a too-short title, then submits a valid incident', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<IncidentForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: /create incident/i }));
    expect(await screen.findByText(/at least 3 characters/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/title/i), 'Suspicious port scan');
    await user.selectOptions(screen.getByLabelText(/severity/i), 'high');
    await user.click(screen.getByRole('button', { name: /create incident/i }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Suspicious port scan', severity: 'high' }),
    );
  });
});
