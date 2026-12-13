// Purpose: Investigation comments list + add-comment form (writers only; Viewers see read-only history).
// Connects to: IncidentDetailsPage, incidentService.addComment.
import { useState } from 'react';
import Button from '../common/Button.jsx';
import { formatDateTime } from '../../utils/formatDate.js';

export default function CommentSection({ comments = [], onAdd, saving = false, canComment = true }) {
  const [body, setBody] = useState('');
  const [error, setError] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!body.trim()) {
      setError('Comment cannot be empty.');
      return;
    }
    setError(null);
    Promise.resolve(onAdd?.(body.trim())).then(() => setBody('')).catch(() => undefined);
  };

  return (
    <div>
      <h3 className="h6">Investigation comments</h3>
      {comments.length === 0 ? (
        <p className="text-muted small">No comments yet.</p>
      ) : (
        <div className="vstack gap-2 mb-3">
          {comments.map((comment) => (
            <div key={comment.id} className="border rounded p-2">
              <div className="d-flex justify-content-between">
                <strong className="small">{comment.author?.fullName || 'User'}</strong>
                <small className="text-muted">{formatDateTime(comment.createdAt)}</small>
              </div>
              <p className="mb-0 small">{comment.body}</p>
            </div>
          ))}
        </div>
      )}
      {canComment ? (
        <form onSubmit={handleSubmit} noValidate>
          {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
          <label className="form-label" htmlFor="comment-body">Add a comment</label>
          <textarea
            id="comment-body"
            className="form-control mb-2"
            rows="3"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="What did you investigate?"
          />
          <Button type="submit" loading={saving}>Add comment</Button>
        </form>
      ) : (
        <p className="text-muted small mb-0">Viewers can read comments but cannot add them.</p>
      )}
    </div>
  );
}
