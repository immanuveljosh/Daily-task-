import { formatTimestamp } from '@/lib/date';
import type { UserActivity } from '@/services';
import { Badge } from './misc';

/** Per-user activity. Counts only, never trade details. */
export const ActivityTable = ({ rows, timezone }: { rows: UserActivity[]; timezone: string }) => (
  <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="User activity">
    <table className="w-full whitespace-nowrap text-left text-sm">
      <thead className="border-b text-muted">
        <tr>
          <th scope="col" className="px-4 py-3 font-medium sm:px-5">User</th>
          <th scope="col" className="px-4 py-3 font-medium">Last login</th>
          <th scope="col" className="px-4 py-3 text-right font-medium">Checklist days filled</th>
          <th scope="col" className="px-4 py-3 text-right font-medium sm:px-5">Entries</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {rows.map(({ user, entryCount, filledDays }) => (
          <tr key={user.id}>
            <th scope="row" className="px-4 py-3 font-normal sm:px-5">
              <span className="flex items-center gap-2 font-medium">
                {user.name}
                {user.role === 'admin' && <Badge tone="brand">Admin</Badge>}
                {user.status === 'inactive' && <Badge>Inactive</Badge>}
              </span>
              <span className="text-muted">{user.email}</span>
            </th>
            <td className="px-4 py-3">{user.lastLoginAt ? formatTimestamp(user.lastLoginAt, timezone) : 'Never'}</td>
            <td className="px-4 py-3 text-right tabular-nums">{filledDays}</td>
            <td className="px-4 py-3 text-right tabular-nums sm:px-5">{entryCount}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
