export const audiences = {
  board: "Current board members",
  service: "Board and active volunteers",
  active: "All active members, including board and volunteers",
  all: "Everyone, including lapsed members"
};

export function inAudience(row, scope) {
  switch(scope) {
    case "board": return row.board===true;
    case "service": return Boolean(row.service);
    case "active": return row.status==="active" || row.status==="expiring_soon";
    case "all": return true;
    default: return false;
  }
}

export function holdReason(row) {
  if (!row.member) return "Link a member record first";
  if (row.member.auth_user_id && !row.user) return "Check login";
  if (row.setup?.error) return row.setup.error;
  if (row.setup?.action==="resend") return "Awaiting first sign-in";
  if (row.setup?.action==="link") return "Existing login · review link";
  if (row.member.auth_user_id || row.user) return "Already linked";
  if (row.setup?.action!=="invite" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.setup.email)) return "Check email address";
  return null;
}
