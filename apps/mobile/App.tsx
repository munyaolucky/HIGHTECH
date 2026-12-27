import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  api,
  ApiError,
  type Me,
  type NotificationItem,
  type StudentFeeStatementResponse,
  type StudentTimetableResponse,
  type TimetableSlot,
} from './src/api';

const NAVY = '#102d50';
const BLUE = '#1769aa';
const GREEN = '#067647';
const AMBER = '#b54708';
const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

type Tab = 'home' | 'alerts' | 'timetable' | 'fees';
const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'alerts', label: 'Alerts' },
  { id: 'timetable', label: 'Timetable' },
  { id: 'fees', label: 'Fees' },
];

function formatKes(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `KES ${safe.toLocaleString('en-KE')}`;
}

function formatDate(raw?: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Login({ onDone }: { onDone: () => void }) {
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async () => {
    setBusy(true);
    setErr('');
    try {
      await api.login(id.trim(), pw);
      onDone();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={s.loginWrap}>
      <Text style={s.brand}>HIGHTECH INTERNATIONAL COLLEGE</Text>
      <Text style={s.sub}>Student Portal</Text>
      <TextInput
        style={s.input}
        placeholder="Registration number or email"
        autoCapitalize="none"
        value={id}
        onChangeText={setId}
        accessibilityLabel="Registration number or email"
      />
      <TextInput
        style={s.input}
        placeholder="Password"
        secureTextEntry
        value={pw}
        onChangeText={setPw}
        accessibilityLabel="Password"
      />
      {!!err && (
        <Text style={s.err} accessibilityRole="alert">
          {err}
        </Text>
      )}
      <Pressable
        style={[s.btn, (busy || !id || !pw) && { opacity: 0.6 }]}
        disabled={busy || !id || !pw}
        onPress={submit}
        accessibilityRole="button"
      >
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Sign in</Text>}
      </Pressable>
    </SafeAreaView>
  );
}

function TimetableView() {
  const [data, setData] = useState<StudentTimetableResponse | null>(null);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const run = useCallback(async () => {
    setRefreshing(true);
    try {
      setData(await api.timetable());
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load timetable.');
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  const grouped = useMemo(() => {
    const map = new Map<string, TimetableSlot[]>();
    for (const slot of data?.slots ?? []) {
      const day = slot.dayOfWeek || 'Scheduled';
      const list = map.get(day) ?? [];
      list.push(slot);
      map.set(day, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => {
      const ia = DAY_ORDER.findIndex((d) => d.toLowerCase() === a.toLowerCase());
      const ib = DAY_ORDER.findIndex((d) => d.toLowerCase() === b.toLowerCase());
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [data]);

  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color={BLUE} />
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={s.scrollPad}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={run} />}
    >
      {!!data?.programmeName && (
        <View style={s.metaBanner}>
          <Text style={s.metaLabel}>{data.studentRegNo}</Text>
          <Text style={s.metaTitle}>{data.programmeName}</Text>
        </View>
      )}
      {!!err && (
        <View style={s.card}>
          <Text style={s.err}>{err}</Text>
        </View>
      )}
      {!err && grouped.length === 0 && (
        <Text style={s.empty}>No timetable sessions published yet.</Text>
      )}
      {grouped.map(([day, slots]) => (
        <View key={day} style={s.daySection}>
          <Text style={s.sectionTitle}>{day}</Text>
          {slots.map((slot) => (
            <View key={slot.id} style={[s.card, slot.isToday && s.todayCard]}>
              <View style={s.rowBetween}>
                <Text style={s.timeText}>
                  {slot.startTime} – {slot.endTime}
                </Text>
                <Text style={s.codeBadge}>{slot.unitCode}</Text>
              </View>
              <Text style={s.cardTitle}>{slot.unitTitle}</Text>
              <View style={s.metaRow}>
                {!!slot.roomName && <Text style={s.cardMeta}>{slot.roomName}</Text>}
                {!!slot.lecturerName && <Text style={s.cardMeta}>{slot.lecturerName}</Text>}
                {!!slot.sessionType && <Text style={s.cardMeta}>{slot.sessionType}</Text>}
              </View>
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function FeesView() {
  const [data, setData] = useState<StudentFeeStatementResponse | null>(null);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const run = useCallback(async () => {
    setRefreshing(true);
    try {
      setData(await api.feeStatement());
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load fee statement.');
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color={BLUE} />
      </View>
    );
  }

  const totalFees = data?.totalFees ?? 0;
  const totalPaid = data?.totalPaid ?? 0;
  const outstandingBalance = data?.outstandingBalance ?? Math.max(0, totalFees - totalPaid);
  const invoices = data?.termInvoices ?? [];
  const entries = (data?.entries ?? []).slice(-12).reverse();
  const receipts = (data?.mpesaVerifications ?? []).slice(0, 6);

  return (
    <ScrollView
      contentContainerStyle={s.scrollPad}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={run} />}
    >
      {!!err && (
        <View style={s.card}>
          <Text style={s.err}>{err}</Text>
        </View>
      )}
      {!err && data && (
        <>
          <View style={s.balanceCard}>
            <Text style={s.balanceLabel}>Outstanding Balance</Text>
            <Text style={s.balanceAmount}>{formatKes(outstandingBalance)}</Text>
            {!!data.account?.termLabel && (
              <Text style={s.balanceSub}>
                {data.account.studentRegNo ? `${data.account.studentRegNo} · ` : ''}
                {data.account.termLabel} {data.account.academicYear ?? ''}
              </Text>
            )}
          </View>

          <View style={s.summaryGrid}>
            <View style={s.summaryBox}>
              <Text style={s.summaryLabel}>Total Billed</Text>
              <Text style={s.summaryValue}>{formatKes(totalFees)}</Text>
            </View>
            <View style={s.summaryBox}>
              <Text style={s.summaryLabel}>Total Paid</Text>
              <Text style={[s.summaryValue, { color: GREEN }]}>{formatKes(totalPaid)}</Text>
            </View>
          </View>

          {invoices.length > 0 && (
            <View style={s.daySection}>
              <Text style={s.sectionTitle}>Term Invoices</Text>
              {invoices.map((inv) => (
                <View key={inv.invoiceNumber} style={s.card}>
                  <View style={s.rowBetween}>
                    <Text style={s.cardTitle}>{inv.termLabel}</Text>
                    <Text
                      style={[
                        s.statusText,
                        { color: inv.status === 'PAID' ? GREEN : inv.status === 'PARTIAL' ? AMBER : '#b42318' },
                      ]}
                    >
                      {inv.status}
                    </Text>
                  </View>
                  <Text style={s.cardMeta}>{inv.invoiceNumber}</Text>
                  <View style={[s.rowBetween, { marginTop: 6 }]}>
                    <Text style={s.cardBody}>Billed: {formatKes(inv.totalBilled)}</Text>
                    <Text style={s.cardTitle}>Due: {formatKes(inv.balanceDue)}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {receipts.length > 0 && (
            <View style={s.daySection}>
              <Text style={s.sectionTitle}>M-Pesa Receipts</Text>
              {receipts.map((r) => (
                <View key={r.paymentId} style={s.card}>
                  <View style={s.rowBetween}>
                    <Text style={s.cardTitle}>{r.mpesaReceiptNumber}</Text>
                    <Text style={[s.cardTitle, { color: GREEN }]}>{formatKes(r.amount)}</Text>
                  </View>
                  <Text style={s.cardMeta}>
                    {r.receiptNumber} · {formatDate(r.paidAt)}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={s.daySection}>
            <Text style={s.sectionTitle}>Recent Activity</Text>
            {entries.length === 0 ? (
              <Text style={s.empty}>No fee transactions recorded yet.</Text>
            ) : (
              entries.map((entry) => (
                <View key={entry.id} style={s.card}>
                  <View style={s.rowBetween}>
                    <Text style={s.cardTitle} numberOfLines={1}>
                      {entry.description}
                    </Text>
                    <Text
                      style={[
                        s.cardTitle,
                        { color: entry.type === 'PAYMENT' ? GREEN : NAVY },
                      ]}
                    >
                      {entry.type === 'PAYMENT' ? `+${formatKes(entry.credit)}` : `-${formatKes(entry.debit)}`}
                    </Text>
                  </View>
                  <View style={s.rowBetween}>
                    <Text style={s.cardMeta}>
                      {entry.reference} · {formatDate(entry.date)}
                    </Text>
                    <Text style={s.cardMeta}>Bal: {formatKes(entry.runningBalance)}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

function Alerts() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const run = useCallback(async () => {
    setRefreshing(true);
    try {
      setItems((await api.notifications()).items);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load.');
    } finally {
      setRefreshing(false);
    }
  }, []);
  useEffect(() => {
    void run();
  }, [run]);
  return (
    <FlatList
      data={items}
      keyExtractor={(n) => String(n.id)}
      contentContainerStyle={s.scrollPad}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={run} />}
      ListEmptyComponent={<Text style={s.empty}>{err || 'No notifications.'}</Text>}
      renderItem={({ item }) => (
        <View style={[s.card, !item.read && s.unreadCard]}>
          <Text style={s.cardTitle}>{item.title}</Text>
          {!!(item.message ?? item.body) && <Text style={s.cardBody}>{item.message ?? item.body}</Text>}
          {!!item.createdAt && <Text style={s.cardMeta}>{formatDate(item.createdAt)}</Text>}
        </View>
      )}
    />
  );
}

export default function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTab] = useState<Tab>('home');
  const refresh = useCallback(async () => {
    try {
      setMe(await api.me());
    } catch {
      setMe(null);
    } finally {
      setChecking(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (checking) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color={BLUE} />
      </View>
    );
  }
  if (!me?.authenticated) {
    return (
      <>
        <StatusBar style="dark" />
        <Login onDone={refresh} />
      </>
    );
  }

  return (
    <SafeAreaView style={s.screen}>
      <StatusBar style="light" />
      <View style={s.header}>
        <View>
          <Text style={s.hTitle}>{me.displayName ?? me.fullName ?? 'Student'}</Text>
          <Text style={s.hSub}>{me.role ?? 'STUDENT'}</Text>
        </View>
        <Pressable
          onPress={async () => {
            await api.logout().catch(() => undefined);
            setMe(null);
          }}
          accessibilityRole="button"
          accessibilityLabel="Log out"
        >
          <Text style={s.logout}>Log out</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1 }}>
        {tab === 'home' && (
          <View style={s.scrollPad}>
            <View style={s.card}>
              <Text style={s.cardTitle}>Welcome back</Text>
              <Text style={s.cardBody}>
                Check your alerts, view your weekly class timetable, and track your fee balance and M-Pesa receipts.
              </Text>
            </View>
            <View style={s.summaryGrid}>
              <Pressable style={s.quickAction} onPress={() => setTab('timetable')} accessibilityRole="button">
                <Text style={s.cardTitle}>Timetable</Text>
                <Text style={s.cardMeta}>View weekly classes</Text>
              </Pressable>
              <Pressable style={s.quickAction} onPress={() => setTab('fees')} accessibilityRole="button">
                <Text style={s.cardTitle}>Fees</Text>
                <Text style={s.cardMeta}>Balance &amp; receipts</Text>
              </Pressable>
            </View>
          </View>
        )}
        {tab === 'alerts' && <Alerts />}
        {tab === 'timetable' && <TimetableView />}
        {tab === 'fees' && <FeesView />}
      </View>
      <View style={s.tabs} accessibilityRole="tablist">
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            style={s.tab}
            onPress={() => setTab(t.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.id }}
          >
            <Text style={[s.tabText, tab === t.id && { color: BLUE, fontWeight: '700' }]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loginWrap: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f4f7fb' },
  brand: { fontSize: 22, fontWeight: '800', color: NAVY, textAlign: 'center' },
  sub: { textAlign: 'center', color: '#52627a', marginBottom: 24 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#cfd9e6', borderRadius: 10, padding: 14, marginBottom: 12, fontSize: 16 },
  btn: { backgroundColor: BLUE, borderRadius: 10, padding: 15, alignItems: 'center', minHeight: 48 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  err: { color: '#b42318', marginBottom: 10 },
  screen: { flex: 1, backgroundColor: '#f4f7fb' },
  scrollPad: { padding: 12, paddingBottom: 24, gap: 10 },
  header: { backgroundColor: NAVY, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hTitle: { color: '#fff', fontWeight: '700', fontSize: 16 },
  hSub: { color: '#b8cde3', fontSize: 12 },
  logout: { color: '#f2b84b', fontWeight: '600', padding: 8 },
  metaBanner: { backgroundColor: '#e8f0fa', borderRadius: 12, padding: 12 },
  metaLabel: { fontSize: 11, fontWeight: '700', color: BLUE, textTransform: 'uppercase' },
  metaTitle: { fontSize: 15, fontWeight: '700', color: NAVY, marginTop: 2 },
  daySection: { gap: 8, marginTop: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, paddingHorizontal: 2 },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  todayCard: { borderColor: BLUE },
  unreadCard: { borderColor: BLUE },
  cardTitle: { fontWeight: '700', color: NAVY, marginBottom: 2, fontSize: 15 },
  cardBody: { color: '#334155', fontSize: 13, lineHeight: 19 },
  cardMeta: { color: '#64748b', fontSize: 12, marginTop: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, marginTop: 4 },
  timeText: { fontSize: 12, fontWeight: '700', color: BLUE },
  codeBadge: { fontSize: 11, fontWeight: '700', color: NAVY, backgroundColor: '#e8f0fa', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  statusText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  balanceCard: { backgroundColor: NAVY, borderRadius: 14, padding: 16 },
  balanceLabel: { color: '#b8cde3', fontSize: 12, fontWeight: '600' },
  balanceAmount: { color: '#fff', fontSize: 26, fontWeight: '800', marginTop: 4 },
  balanceSub: { color: '#dbeafe', fontSize: 12, marginTop: 6 },
  summaryGrid: { flexDirection: 'row', gap: 10 },
  summaryBox: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  summaryLabel: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  summaryValue: { fontSize: 16, fontWeight: '800', color: NAVY, marginTop: 4 },
  quickAction: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#e2e8f0' },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 28 },
  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  tabText: { color: '#64748b', fontSize: 13 },
});
