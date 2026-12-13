export function financeAccess(meta = {}) {
  return meta.role === "admin" || (meta.role === "board_member" && meta.thm_finance === true);
}

export function accessChange(current, next, self) {
  if (!next || !["member", "board_member", "admin"].includes(next.role) ||
      typeof next.board !== "boolean" || typeof next.finance !== "boolean" ||
      (next.role === "board_member" && !next.board) ||
      (next.finance && next.role !== "board_member") ||
      (self && next.role !== current.role)) return null;
  return { role: next.role, thm_board: next.board, thm_finance: next.finance };
}

export function directory(members, volunteers, users) {
  const accounts = new Map(users.map(u => [u.id, u]));
  const linked = new Map();
  const rows = members.map(m => {
    const user = accounts.get(m.auth_user_id);
    const meta = user?.app_metadata || {};
    const board = meta.role === "board_member" || (meta.thm_board ?? (m.member_label === "board_member")) === true;
    const row = { member:m, user, board, volunteers:[] };
    linked.set(m.id, row);
    return row;
  });
  for (const v of volunteers) {
    const row = linked.get(v.member_id);
    if (row) row.volunteers.push(v);
    else rows.push({member:null, board:false, volunteers:[v]});
  }
  return rows.map(row => {
    const service = row.board ? "Board" : row.volunteers.some(v => v.status === "active") ? "Volunteer" : null;
    return {...row, service, status:service ? "active" : row.member?.status || "unregistered"};
  });
}

const basic = new Set(("id first_name last_name email phone address street_address city state zip_code membership_tier member_label donor_class donor_level status expiration_date renewal_due_date membership_start_date start_date created_at").split(" "));
export function memberView(row, admin) {
  const fields = Object.fromEntries(Object.entries(row.member || {}).filter(([key]) =>
    admin ? key !== "unsubscribe_hash" : basic.has(key)));
  return {...fields, ...(admin ? {record_status:row.member?.status} : {}), status:row.status, service:row.service};
}
