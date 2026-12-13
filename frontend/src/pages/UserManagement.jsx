// Purpose: Administrator-only user management: list/search users, change roles, activate/deactivate.
// Self-demotion and last-administrator protections are enforced by the backend and surfaced here.
// Connects to: authService (user endpoints), ConfirmDialog, useFetch. Route is RoleRoute-guarded.
import { useMemo, useState } from 'react';
import { useFetch } from '../hooks/useFetch.js';
import { useAuth } from '../hooks/useAuth.js';
import authService from '../services/authService.js';
import { apiErrorMessage } from '../services/api.js';
import { showToast } from '../utils/toast.js';
import { ROLES } from '../utils/constants.js';
import Loader from '../components/common/Loader.jsx';
import Button from '../components/common/Button.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { formatDateTime } from '../utils/formatDate.js';

const PAGE_SIZE = 20;
const ROLE_OPTIONS = [ROLES.ADMIN, ROLES.ANALYST, ROLES.VIEWER];

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(null); // {user, action:'role'|'deactivate'|'activate', roleName?}
  const [busyId, setBusyId] = useState(null);

  const query = useMemo(() => ({ page, limit: PAGE_SIZE, ...(search ? { search } : {}) }), [page, search]);
  const users = useFetch(() => authService.listUsers(query), [query]);

  const runPending = async () => {
    if (!pending) return;
    const { user, action, roleName } = pending;
    setBusyId(user.id);
    try {
      if (action === 'role') {
        await authService.changeRole(user.id, { roleName });
        showToast(`${user.fullName} is now a ${roleName}.`, 'success');
      } else {
        await authService.setUserStatus(user.id, action === 'activate');
        showToast(`${user.fullName} has been ${action === 'activate' ? 'activated' : 'deactivated'}.`, 'success');
      }
      await users.refetch();
    } catch (err) {
      showToast(apiErrorMessage(err, 'Action failed.'), 'error');
    } finally {
      setBusyId(null);
      setPending(null);
    }
  };

  const meta = users.data?.meta || { page: 1, total: 0, totalPages: 0 };

  return (
    <div>
      <div className="mb-3">
        <label className="form-label" htmlFor="user-search">Search users</label>
        <input
          id="user-search"
          className="form-control"
          style={{ maxWidth: 420 }}
          placeholder="Name or email"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      <section className="card">
        <div className="card-body">
          {users.loading ? (
            <Loader inline label="Loading users..." />
          ) : users.error ? (
            <div className="alert alert-danger mb-0" role="alert">{users.error}</div>
          ) : !users.data?.data?.length ? (
            <p className="text-muted mb-0">No users found.</p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
                <tbody>
                  {users.data.data.map((person) => {
                    const isSelf = person.id === currentUser?.id;
                    return (
                      <tr key={person.id}>
                        <td>
                          <div className="fw-semibold">{person.fullName} {isSelf && <span className="badge bg-secondary">You</span>}</div>
                          <small className="text-muted">{person.email}</small>
                        </td>
                        <td>
                          <StatusBadge value={person.role?.name} kind="status" />
                          <select
                            className="form-select form-select-sm mt-1"
                            aria-label={`Change role for ${person.fullName}`}
                            value={person.role?.name || ''}
                            disabled={busyId === person.id}
                            onChange={(e) => {
                              if (e.target.value !== person.role?.name) {
                                setPending({ user: person, action: 'role', roleName: e.target.value });
                              }
                            }}
                          >
                            {ROLE_OPTIONS.map((role) => <option key={role} value={role}>{role}</option>)}
                          </select>
                        </td>
                        <td>{person.isActive ? <span className="badge bg-success">Active</span> : <span className="badge bg-secondary">Inactive</span>}</td>
                        <td>{formatDateTime(person.createdAt)}</td>
                        <td>
                          {person.isActive ? (
                            <Button variant="danger" disabled={isSelf || busyId === person.id} onClick={() => setPending({ user: person, action: 'deactivate' })}>
                              Deactivate
                            </Button>
                          ) : (
                            <Button variant="outline" disabled={busyId === person.id} onClick={() => setPending({ user: person, action: 'activate' })}>
                              Activate
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {meta.totalPages > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3">
              <span className="text-muted small">Page {meta.page} of {meta.totalPages} ({meta.total} users)</span>
              <div className="d-flex gap-2">
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
                <Button variant="outline" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(pending)}
        title={
          pending?.action === 'role'
            ? 'Change user role?'
            : pending?.action === 'deactivate'
              ? 'Deactivate user?'
              : 'Activate user?'
        }
        message={
          pending?.action === 'role'
            ? `${pending.user.fullName} will become a ${pending.roleName}.`
            : pending?.action === 'deactivate'
              ? `${pending.user.fullName} will no longer be able to log in.`
              // : `${pending.user.fullName} will be able to log in again.`
              : `${pending?.user?.fullName ?? 'This user'} will be able to log in again.`
        }
        confirmLabel={pending?.action === 'deactivate' ? 'Deactivate' : 'Confirm'}
        danger={pending?.action === 'deactivate'}
        loading={Boolean(busyId)}
        onCancel={() => setPending(null)}
        onConfirm={runPending}
      />
    </div>
  );
}
