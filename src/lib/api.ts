export interface SqlBusinessAccount {
  id: number;
  userUid: string;
  accountCode: string;
  name: string;
  mask: string;
  accountNumber: string | null;
  achRoutingNumber: string | null;
  domesticWireRoutingNumber: string | null;
  internationalSwiftCode: string | null;
  accountType: 'checking' | 'savings' | 'credit' | 'loc' | string;
  balanceCents: number;
  availableCents: number;
  detailLabel: string;
  detailValue: string;
}

export interface SqlBusinessTransaction {
  id: number;
  userUid: string;
  accountId: number;
  txDate: string;
  description: string;
  category: string;
  amountCents: number;
  status: string;
}

export interface SqlBusinessApplication {
  id: number;
  productType: string;
  businessName: string;
  entityType: string;
  contactEmail: string;
  offerCode: string | null;
  referenceCode: string;
  createdAt: string;
}

export interface SqlAppointment {
  id: number;
  contactName: string;
  businessName: string;
  contactEmail: string;
  topic: string;
  meetingMode: string;
  preferredDate: string;
  preferredTime: string;
  createdAt: string;
}

export interface DashboardPayload {
  accounts: SqlBusinessAccount[];
  transactions: SqlBusinessTransaction[];
  applications: SqlBusinessApplication[];
  appointments: SqlAppointment[];
}

async function authedFetch<T>(url: string, token: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'Request failed. Please try again.');
  }
  return data as T;
}

export function fetchDashboard(token: string) {
  return authedFetch<DashboardPayload>('/api/dashboard', token);
}

export function submitZellePayment(
  token: string,
  payload: { mode: 'send' | 'request'; counterparty: string; amount: number; memo: string }
) {
  return authedFetch<{ account: SqlBusinessAccount; transaction: SqlBusinessTransaction }>(
    '/api/zelle',
    token,
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export function submitInternalTransfer(
  token: string,
  payload: { fromAccountId: number; toAccountId: number; amount: number }
) {
  return authedFetch<{
    fromAccount: SqlBusinessAccount;
    toAccount: SqlBusinessAccount;
    transaction: SqlBusinessTransaction;
  }>('/api/transfers', token, { method: 'POST', body: JSON.stringify(payload) });
}

export function submitBusinessApplication(
  token: string,
  payload: {
    productType: string;
    businessName: string;
    entityType: string;
    contactEmail: string;
    offerCode?: string;
    details?: Record<string, unknown>;
  }
) {
  return authedFetch<SqlBusinessApplication>('/api/applications', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitAppointment(
  token: string,
  payload: {
    contactName: string;
    businessName: string;
    contactEmail: string;
    topic: string;
    meetingMode: string;
    preferredDate: string;
    preferredTime: string;
  }
) {
  return authedFetch<SqlAppointment>('/api/appointments', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function cancelAppointment(token: string, appointmentId: number) {
  return authedFetch<{ deletedId: number }>(`/api/appointments/${appointmentId}`, token, {
    method: 'DELETE',
  });
}

export function submitCardPayment(
  token: string,
  payload: { fromAccountId: number; cardAccountId: number; amount: number }
) {
  return authedFetch<{
    fromAccount: SqlBusinessAccount;
    cardAccount: SqlBusinessAccount;
    transaction: SqlBusinessTransaction;
  }>('/api/card-payments', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
