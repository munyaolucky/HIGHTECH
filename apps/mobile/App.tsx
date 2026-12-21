import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { api, ApiError, type Me, type NotificationItem } from './src/api';

const NAVY = '#102d50';
const BLUE = '#1769aa';
type Tab = 'home' | 'alerts' | 'timetable' | 'fees';
const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'alerts', label: 'Alerts' },
  { id: 'timetable', label: 'Timetable' },
  { id: 'fees', label: 'Fees' },
];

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
      <Text style={s.brand}>HI-TECH COLLEGE</Text>
      <Text style={s.sub}>Student Portal</Text>
      <TextInput style={s.input} placeholder="Registration number or email" autoCapitalize="none" value={id} onChangeText={setId} accessibilityLabel="Registration number or email" />
      <TextInput style={s.input} placeholder="Password" secureTextEntry value={pw} onChangeText={setPw} accessibilityLabel="Password" />
      {!!err && <Text style={s.err} accessibilityRole="alert">{err}</Text>}
      <Pressable style={[s.btn, (busy || !id || !pw) && { opacity: 0.6 }]} disabled={busy || !id || !pw} onPress={submit} accessibilityRole="button">
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Sign in</Text>}
      </Pressable>
    </SafeAreaView>
  );
}

function JsonCard({ load }: { load: () => Promise<unknown> }) {
  const [data, setData] = useState<unknown>(null);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const run = useCallback(async () => {
    setRefreshing(true);
    try { setData(await load()); setErr(''); } catch (e) { setErr(e instanceof Error ? e.message : 'Failed to load.'); } finally { setRefreshing(false); }
  }, [load]);
  useEffect(() => { void run(); }, [run]);
  return (
    <FlatList
      data={[0]}
      keyExtractor={() => 'k'}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={run} />}
      renderItem={() => (
        <View style={s.card}>
          {err ? <Text style={s.err}>{err}</Text> : <Text selectable style={s.mono}>{data ? JSON.stringify(data, null, 2) : 'Loading...'}</Text>}
        </View>
      )}
    />
  );
}

function Alerts() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const run = useCallback(async () => {
    setRefreshing(true);
    try { setItems((await api.notifications()).items); setErr(''); } catch (e) { setErr(e instanceof Error ? e.message : 'Failed to load.'); } finally { setRefreshing(false); }
  }, []);
  useEffect(() => { void run(); }, [run]);
  return (
    <FlatList
      data={items}
      keyExtractor={(n) => String(n.id)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={run} />}
      ListEmptyComponent={<Text style={s.empty}>{err || 'No notifications.'}</Text>}
      renderItem={({ item }) => (
        <View style={[s.card, !item.read && { borderLeftWidth: 4, borderLeftColor: BLUE }]}>
          <Text style={s.cardTitle}>{item.title}</Text>
          {!!(item.message ?? item.body) && <Text style={s.cardBody}>{item.message ?? item.body}</Text>}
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
    try { setMe(await api.me()); } catch { setMe(null); } finally { setChecking(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  if (checking) return <View style={s.center}><ActivityIndicator size="large" color={BLUE} /></View>;
  if (!me?.authenticated) return <><StatusBar style="dark" /><Login onDone={refresh} /></>;

  return (
    <SafeAreaView style={s.screen}>
      <StatusBar style="light" />
      <View style={s.header}>
        <View>
          <Text style={s.hTitle}>{me.displayName ?? me.fullName ?? 'Student'}</Text>
          <Text style={s.hSub}>{me.role ?? 'STUDENT'}</Text>
        </View>
        <Pressable onPress={async () => { await api.logout().catch(() => undefined); setMe(null); }} accessibilityRole="button" accessibilityLabel="Log out">
          <Text style={s.logout}>Log out</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1 }}>
        {tab === 'home' && <View style={s.card}><Text style={s.cardTitle}>Welcome</Text><Text style={s.cardBody}>Use the tabs below for alerts, your timetable and your fee statement.</Text></View>}
        {tab === 'alerts' && <Alerts />}
        {tab === 'timetable' && <JsonCard load={api.timetable} />}
        {tab === 'fees' && <JsonCard load={api.feeStatement} />}
      </View>
      <View style={s.tabs} accessibilityRole="tablist">
        {TABS.map((t) => (
          <Pressable key={t.id} style={s.tab} onPress={() => setTab(t.id)} accessibilityRole="tab" accessibilityState={{ selected: tab === t.id }}>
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
  header: { backgroundColor: NAVY, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hTitle: { color: '#fff', fontWeight: '700', fontSize: 16 },
  hSub: { color: '#b8cde3', fontSize: 12 },
  logout: { color: '#f2b84b', fontWeight: '600', padding: 8 },
  card: { backgroundColor: '#fff', margin: 12, padding: 14, borderRadius: 12 },
  cardTitle: { fontWeight: '700', color: NAVY, marginBottom: 4 },
  cardBody: { color: '#334155' },
  mono: { fontFamily: 'Courier', fontSize: 12, color: '#334155' },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 40 },
  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  tabText: { color: '#64748b', fontSize: 13 },
});
