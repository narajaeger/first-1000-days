import React, { useState, useEffect } from 'react';
import { Heart, Home, BookOpen, TrendingUp, Award, User, Plus, Smile, Droplet, Moon, Activity, ChevronRight, Baby, Sparkles, Check, LogOut, Mail, Lock, Trash2 } from 'lucide-react';
import { auth, db } from './firebase';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  onAuthStateChanged,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  collection,
  addDoc,
  query,
  where,
  onSnapshot,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc
} from 'firebase/firestore';

const DEFAULT_MILESTONES = [
  { id: 1, title: 'First heartbeat detected', completed: true, week: 8 },
  { id: 2, title: 'First ultrasound', completed: true, week: 12 },
  { id: 3, title: 'Anatomy scan', completed: false, week: 20 },
  { id: 4, title: 'First kick felt', completed: false, week: 22 },
  { id: 5, title: 'Glucose test', completed: false, week: 26 },
];

export default function App() {
  // Auth states
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // App states
  const [activeTab, setActiveTab] = useState('home');
  const [showLogModal, setShowLogModal] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [logModalType, setLogModalType] = useState('mood'); // mood, water, sleep, activity
  const [logNote, setLogNote] = useState('');
  const [selectedMood, setSelectedMood] = useState('');
  const [logValue, setLogValue] = useState('');
  
  // Firestore data
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);

  const [milestones, setMilestones] = useState(DEFAULT_MILESTONES);

  const dailyTip = {
    title: "Folate is your friend",
    text: "Week 18: Your baby's brain is developing rapidly. Foods rich in folate like spinach, lentils, and avocados support healthy neural development.",
    source: "UNICEF Nutrition Guide"
  };

  const moodOptions = [
    { emoji: '😢', label: 'Sad' },
    { emoji: '😕', label: 'Down' },
    { emoji: '😐', label: 'Okay' },
    { emoji: '🙂', label: 'Good' },
    { emoji: '😊', label: 'Happy' },
  ];

  const logTypeConfig = {
    mood: { title: 'How are you feeling?', icon: '😊', color: '#fce7e7' },
    water: { title: 'Log water intake', icon: '💧', color: '#e0f2fe' },
    sleep: { title: 'Log sleep hours', icon: '🌙', color: '#e0e7ff' },
    activity: { title: 'Log activity', icon: '🏃', color: '#fef3c7' },
  };

  // Listen for auth changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Sync milestones to/from Firestore
  useEffect(() => {
    if (!user) {
      setMilestones(DEFAULT_MILESTONES);
      return;
    }

    const milestoneRef = doc(db, 'userMilestones', user.uid);
    const unsubscribe = onSnapshot(milestoneRef, (docSnap) => {
      if (docSnap.exists()) {
        setMilestones(docSnap.data().milestones || DEFAULT_MILESTONES);
      }
    }, (error) => {
      console.error("Error loading milestones:", error);
    });

    return () => unsubscribe();
  }, [user]);

  // Listen for user's logs in real-time
  useEffect(() => {
    if (!user) {
      setLogs([]);
      return;
    }
    
    setLogsLoading(true);
    const q = query(
      collection(db, 'logs'),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const logsList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      logsList.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() ?? 0;
        const bTime = b.createdAt?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
      setLogs(logsList);
      setLogsLoading(false);
    }, (error) => {
      console.error("Error loading logs:", error);
      setLogsLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  // Sign Up
  const handleSignUp = async (e) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(userCredential.user, { displayName: displayName });
      setEmail('');
      setPassword('');
      setDisplayName('');
    } catch (error) {
      if (error.code === 'auth/email-already-in-use') setAuthError('Email ini sudah terdaftar. Coba login.');
      else if (error.code === 'auth/weak-password') setAuthError('Password minimal 6 karakter.');
      else if (error.code === 'auth/invalid-email') setAuthError('Format email tidak valid.');
      else setAuthError('Terjadi kesalahan: ' + error.message);
    }
    setSubmitting(false);
  };

  // Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      setEmail('');
      setPassword('');
    } catch (error) {
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found') {
        setAuthError('Email atau password salah.');
      } else setAuthError('Terjadi kesalahan: ' + error.message);
    }
    setSubmitting(false);
  };

  // Logout
  const handleLogout = async () => {
    await signOut(auth);
  };

  // Save log to Firestore
  const handleSaveLog = async () => {
    if (!user) return;

    let value = '';
    let icon = '';

    if (logModalType === 'mood') {
      if (!selectedMood) return;
      const mood = moodOptions.find(m => m.emoji === selectedMood);
      value = mood.label;
      icon = mood.emoji;
    } else {
      if (!logValue.trim()) return;
      value = logValue;
      icon = logTypeConfig[logModalType].icon;
    }

    try {
      await addDoc(collection(db, 'logs'), {
        userId: user.uid,
        type: logModalType,
        value: value,
        icon: icon,
        note: logNote,
        createdAt: serverTimestamp(),
      });

      // Reset form
      setShowLogModal(false);
      setSelectedMood('');
      setLogValue('');
      setLogNote('');
    } catch (error) {
      console.error("Error saving log:", error);
      alert('Gagal menyimpan: ' + error.message);
    }
  };

  // Delete log from Firestore
  const handleDeleteLog = async (logId) => {
    try {
      await deleteDoc(doc(db, 'logs', logId));
    } catch (error) {
      console.error("Error deleting log:", error);
    }
  };

  const openLogModal = (type) => {
    setLogModalType(type);
    setSelectedMood('');
    setLogValue('');
    setLogNote('');
    setShowLogModal(true);
  };

  const toggleMilestone = async (id) => {
    const updated = milestones.map(m => {
      if (m.id === id && !m.completed) {
        setShowCelebration(true);
        setTimeout(() => setShowCelebration(false), 2000);
        return { ...m, completed: true };
      }
      return m;
    });
    setMilestones(updated);
    if (user) {
      try {
        await setDoc(doc(db, 'userMilestones', user.uid), { milestones: updated });
      } catch (error) {
        console.error("Error saving milestone:", error);
      }
    }
  };

  // Helper: format date
  const formatLogDate = (timestamp) => {
    if (!timestamp) return 'Just now';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const today = new Date();
    const isToday = date.toDateString() === today.toDateString();
    if (isToday) {
      return 'Today ' + date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // STYLES
  const styles = {
    container: { maxWidth: '450px', margin: '0 auto', minHeight: '100vh', backgroundColor: '#fafaf9', fontFamily: 'system-ui, sans-serif', position: 'relative', paddingBottom: '80px' },
    header: { padding: '48px 24px 24px', background: 'linear-gradient(135deg, #fce7e7 0%, #fef3c7 50%, #d1fae5 100%)' },
    headerTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' },
    progressCard: { background: 'white', borderRadius: '24px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' },
    cardRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' },
    label: { fontSize: '11px', color: '#a8a29e', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 },
    section: { padding: '0 24px', marginTop: '24px' },
    sectionTitle: { fontSize: '18px', color: '#292524', marginBottom: '12px', fontWeight: 600 },
    nav: { position: 'fixed', bottom: 0, left: 0, right: 0, maxWidth: '450px', margin: '0 auto', background: 'white', borderTop: '1px solid #f5f5f4', padding: '8px', display: 'flex', justifyContent: 'space-around' },
    navBtn: { background: 'none', border: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', padding: '8px 12px', cursor: 'pointer' },
    fab: { position: 'fixed', bottom: '96px', right: 'max(24px, calc(50% - 200px))', width: '56px', height: '56px', borderRadius: '50%', background: 'linear-gradient(135deg, #fb7185, #f43f5e)', border: 'none', boxShadow: '0 4px 12px rgba(244,63,94,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', cursor: 'pointer' },
    input: { width: '100%', padding: '14px 16px 14px 44px', borderRadius: '14px', border: '1.5px solid #e7e5e4', fontSize: '15px', background: 'white', outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit' },
    primaryBtn: { width: '100%', padding: '14px', borderRadius: '14px', background: 'linear-gradient(135deg, #fb7185, #f43f5e)', color: 'white', border: 'none', fontSize: '16px', fontWeight: 600, cursor: 'pointer', marginTop: '8px' },
    inputWrapper: { position: 'relative', marginBottom: '12px' },
    inputIcon: { position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#a8a29e' },
  };

  // ============== LOADING ==============
  if (authLoading) {
    return (
      <div style={{ ...styles.container, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <Baby size={48} color="#fb7185" />
          <p style={{ color: '#78716c', marginTop: '12px' }}>Loading...</p>
        </div>
      </div>
    );
  }

  // ============== AUTH SCREEN ==============
  if (!user) {
    return (
      <div style={{ ...styles.container, paddingBottom: 0 }}>
        <div style={{ padding: '60px 24px 40px', background: 'linear-gradient(135deg, #fce7e7 0%, #fef3c7 50%, #d1fae5 100%)', textAlign: 'center' }}>
          <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'white', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', marginBottom: '16px' }}>
            <Heart size={32} color="#fb7185" />
          </div>
          <h1 style={{ fontSize: '28px', color: '#292524', margin: '0 0 8px', fontWeight: 700 }}>First 1000 Days</h1>
          <p style={{ fontSize: '14px', color: '#78716c', margin: 0 }}>Your baby's journey begins here 🌸</p>
        </div>

        <div style={{ padding: '32px 24px' }}>
          <div style={{ display: 'flex', background: '#f5f5f4', borderRadius: '14px', padding: '4px', marginBottom: '24px' }}>
            <button onClick={() => { setAuthMode('login'); setAuthError(''); }} style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', background: authMode === 'login' ? 'white' : 'transparent', color: '#292524', fontWeight: 600, cursor: 'pointer', fontSize: '14px' }}>Login</button>
            <button onClick={() => { setAuthMode('signup'); setAuthError(''); }} style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', background: authMode === 'signup' ? 'white' : 'transparent', color: '#292524', fontWeight: 600, cursor: 'pointer', fontSize: '14px' }}>Sign Up</button>
          </div>

          <form onSubmit={authMode === 'login' ? handleLogin : handleSignUp}>
            {authMode === 'signup' && (
              <div style={styles.inputWrapper}>
                <User size={18} style={styles.inputIcon} />
                <input type="text" placeholder="Your name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required style={styles.input} />
              </div>
            )}
            <div style={styles.inputWrapper}>
              <Mail size={18} style={styles.inputIcon} />
              <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required style={styles.input} />
            </div>
            <div style={styles.inputWrapper}>
              <Lock size={18} style={styles.inputIcon} />
              <input type="password" placeholder="Password (min 6 characters)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} style={styles.input} />
            </div>
            {authError && <div style={{ background: '#fee2e2', color: '#991b1b', padding: '12px', borderRadius: '12px', fontSize: '13px', marginBottom: '12px' }}>{authError}</div>}
            <button type="submit" disabled={submitting} style={{ ...styles.primaryBtn, opacity: submitting ? 0.6 : 1 }}>
              {submitting ? 'Loading...' : (authMode === 'login' ? 'Login' : 'Create Account')}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ============== HOME ==============
  const HomeView = () => (
    <div>
      <div style={styles.header}>
        <div style={styles.headerTop}>
          <div>
            <p style={{ color: '#78716c', fontSize: '14px', margin: 0 }}>Good morning,</p>
            <h1 style={{ fontSize: '24px', color: '#292524', margin: '4px 0 0', fontWeight: 600 }}>
              {user.displayName || 'Friend'} 🌸
            </h1>
          </div>
          <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <User size={20} color="#57534e" />
          </div>
        </div>
        <div style={styles.progressCard}>
          <div style={styles.cardRow}>
            <div>
              <p style={styles.label}>Day 126 of 1000</p>
              <p style={{ fontSize: '18px', color: '#292524', margin: '4px 0 0', fontWeight: 500 }}>Week 18 of pregnancy</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <Baby size={32} color="#fb7185" />
              <p style={{ fontSize: '11px', color: '#a8a29e', margin: '4px 0 0' }}>Bell pepper</p>
            </div>
          </div>
          <div style={{ width: '100%', height: '8px', background: '#f5f5f4', borderRadius: '999px', marginBottom: '8px' }}>
            <div style={{ height: '8px', background: 'linear-gradient(90deg, #fda4af, #6ee7b7)', borderRadius: '999px', width: '12.6%' }} />
          </div>
          <p style={{ fontSize: '11px', color: '#a8a29e', textAlign: 'right', margin: 0 }}>13% of journey</p>
        </div>
      </div>

      <div style={styles.section}>
        <div style={{ background: '#ecfdf5', border: '1px solid #d1fae5', borderRadius: '16px', padding: '20px', display: 'flex', gap: '12px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#a7f3d0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Sparkles size={20} color="#047857" />
          </div>
          <div>
            <p style={{ fontSize: '11px', color: '#047857', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>Today's Tip</p>
            <h3 style={{ fontWeight: 500, color: '#292524', margin: '4px 0' }}>{dailyTip.title}</h3>
            <p style={{ fontSize: '14px', color: '#57534e', lineHeight: 1.6, margin: 0 }}>{dailyTip.text}</p>
          </div>
        </div>
      </div>

      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>Quick Log</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
          {[
            { type: 'mood', icon: Smile, label: 'Mood', bg: '#fce7e7', color: '#e11d48' },
            { type: 'water', icon: Droplet, label: 'Water', bg: '#e0f2fe', color: '#0284c7' },
            { type: 'sleep', icon: Moon, label: 'Sleep', bg: '#e0e7ff', color: '#4f46e5' },
            { type: 'activity', icon: Activity, label: 'Activity', bg: '#fef3c7', color: '#d97706' },
          ].map((item, i) => (
            <button key={i} onClick={() => openLogModal(item.type)} style={{ background: 'white', border: 'none', borderRadius: '16px', padding: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: item.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <item.icon size={20} color={item.color} />
              </div>
              <span style={{ fontSize: '12px', color: '#57534e' }}>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>Your Entries</h2>
        {logsLoading ? (
          <p style={{ textAlign: 'center', color: '#a8a29e', fontSize: '14px' }}>Loading...</p>
        ) : logs.length === 0 ? (
          <div style={{ background: 'white', borderRadius: '16px', padding: '32px 16px', textAlign: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <p style={{ color: '#a8a29e', fontSize: '14px', margin: 0 }}>No entries yet</p>
            <p style={{ color: '#a8a29e', fontSize: '12px', margin: '4px 0 0' }}>Tap the + button to add your first log!</p>
          </div>
        ) : (
          logs.map(log => (
            <div key={log.id} style={{ background: 'white', borderRadius: '16px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
              <span style={{ fontSize: '24px' }}>{log.icon}</span>
              <div style={{ flex: 1 }}>
                <p style={styles.label}>{log.type} · {formatLogDate(log.createdAt)}</p>
                <p style={{ fontSize: '14px', color: '#292524', margin: '4px 0 0' }}>{log.value}</p>
                {log.note && <p style={{ fontSize: '12px', color: '#78716c', margin: '4px 0 0', fontStyle: 'italic' }}>{log.note}</p>}
              </div>
              <button onClick={() => handleDeleteLog(log.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}>
                <Trash2 size={16} color="#d6d3d1" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );

  // ============== MILESTONES ==============
  const MilestonesView = () => (
    <div>
      <div style={{ padding: '48px 24px 16px' }}>
        <h1 style={{ fontSize: '24px', color: '#292524', margin: '0 0 4px', fontWeight: 600 }}>Milestones</h1>
        <p style={{ fontSize: '14px', color: '#78716c', margin: 0 }}>Every step is worth celebrating</p>
      </div>
      <div style={styles.section}>
        <div style={{ background: 'linear-gradient(135deg, #d1fae5, #fef3c7, #fce7e7)', borderRadius: '24px', padding: '24px', marginBottom: '24px' }}>
          <div style={styles.cardRow}>
            <div>
              <p style={styles.label}>Achieved</p>
              <p style={{ fontSize: '32px', color: '#292524', margin: '4px 0 0', fontWeight: 600 }}>
                {milestones.filter(m => m.completed).length} / {milestones.length}
              </p>
            </div>
            <Award size={48} color="#f59e0b" />
          </div>
        </div>
        {milestones.map(m => (
          <button key={m.id} onClick={() => toggleMilestone(m.id)} style={{ width: '100%', background: 'white', borderRadius: '16px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '12px', border: 'none', cursor: 'pointer', marginBottom: '12px', textAlign: 'left' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: m.completed ? '#10b981' : '#f5f5f4', border: m.completed ? 'none' : '2px dashed #d6d3d1' }}>
              {m.completed && <Check size={20} color="white" />}
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: '14px', fontWeight: 500, color: m.completed ? '#a8a29e' : '#292524', textDecoration: m.completed ? 'line-through' : 'none', margin: 0 }}>
                {m.title}
              </p>
              <p style={{ fontSize: '11px', color: '#a8a29e', margin: '4px 0 0' }}>Week {m.week}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  // ============== PROFILE ==============
  const ProfileView = () => (
    <div>
      <div style={{ padding: '48px 24px 32px', background: 'linear-gradient(135deg, #fce7e7 0%, #fef3c7 100%)', textAlign: 'center' }}>
        <div style={{ width: '96px', height: '96px', borderRadius: '50%', background: 'white', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', marginBottom: '12px' }}>
          <Heart size={40} color="#fb7185" />
        </div>
        <h1 style={{ fontSize: '24px', color: '#292524', margin: '0 0 4px', fontWeight: 600 }}>{user.displayName || 'Friend'}</h1>
        <p style={{ fontSize: '14px', color: '#78716c', margin: 0 }}>{user.email}</p>
        <p style={{ fontSize: '12px', color: '#a8a29e', margin: '8px 0 0' }}>{logs.length} entries logged</p>
      </div>
      <div style={styles.section}>
        <button onClick={handleLogout} style={{ width: '100%', background: 'white', borderRadius: '16px', padding: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '12px', border: 'none', cursor: 'pointer', color: '#dc2626' }}>
          <LogOut size={20} />
          <span style={{ fontSize: '15px', fontWeight: 500 }}>Logout</span>
        </button>
      </div>
    </div>
  );

  const SimplePage = ({ title, subtitle }) => (
    <div style={{ padding: '48px 24px' }}>
      <h1 style={{ fontSize: '24px', color: '#292524', margin: '0 0 4px', fontWeight: 600 }}>{title}</h1>
      <p style={{ fontSize: '14px', color: '#78716c', margin: 0 }}>{subtitle}</p>
      <div style={{ marginTop: '32px', textAlign: 'center', color: '#a8a29e' }}>
        <p>Coming soon ✨</p>
      </div>
    </div>
  );

  const config = logTypeConfig[logModalType];

  return (
    <div style={styles.container}>
      {activeTab === 'home' && <HomeView />}
      {activeTab === 'journal' && <SimplePage title="Journal" subtitle="Capture every precious moment" />}
      {activeTab === 'milestones' && <MilestonesView />}
      {activeTab === 'growth' && <SimplePage title="Growth" subtitle="Tracking healthy development" />}
      {activeTab === 'profile' && <ProfileView />}

      {/* Log Modal */}
      {showLogModal && (
        <div onClick={() => setShowLogModal(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 50, display: 'flex', alignItems: 'flex-end' }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: '450px', margin: '0 auto', background: 'white', borderRadius: '24px 24px 0 0', padding: '24px', maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ width: '48px', height: '4px', background: '#e7e5e4', borderRadius: '999px', margin: '0 auto 16px' }} />
            <h3 style={{ fontSize: '20px', color: '#292524', margin: '0 0 16px', fontWeight: 600 }}>{config.title}</h3>

            {logModalType === 'mood' ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px', marginBottom: '16px' }}>
                {moodOptions.map((m, i) => (
                  <button key={i} onClick={() => setSelectedMood(m.emoji)} style={{ aspectRatio: '1', background: selectedMood === m.emoji ? config.color : '#fafaf9', border: selectedMood === m.emoji ? '2px solid #fb7185' : '2px solid transparent', borderRadius: '16px', fontSize: '32px', cursor: 'pointer' }}>
                    {m.emoji}
                  </button>
                ))}
              </div>
            ) : (
              <input type="text" placeholder={
                logModalType === 'water' ? 'e.g. 6 glasses' :
                logModalType === 'sleep' ? 'e.g. 7 hours' :
                'e.g. 30 min walk'
              } value={logValue} onChange={(e) => setLogValue(e.target.value)} style={{ ...styles.input, padding: '14px 16px', marginBottom: '12px' }} />
            )}

            <textarea placeholder="Add a note (optional)..." value={logNote} onChange={(e) => setLogNote(e.target.value)} rows="2" style={{ ...styles.input, padding: '12px 16px', marginBottom: '12px', resize: 'none', fontFamily: 'inherit' }} />

            <button onClick={handleSaveLog} style={styles.primaryBtn}>Save Entry</button>
          </div>
        </div>
      )}

      {showCelebration && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <div style={{ background: 'white', borderRadius: '24px', padding: '32px', boxShadow: '0 20px 50px rgba(0,0,0,0.2)', textAlign: 'center' }}>
            <div style={{ fontSize: '64px', marginBottom: '12px' }}>🎉</div>
            <p style={{ fontSize: '18px', color: '#292524', margin: 0, fontWeight: 600 }}>Milestone reached!</p>
          </div>
        </div>
      )}

      <button onClick={() => openLogModal('mood')} style={styles.fab}>
        <Plus size={24} />
      </button>

      <div style={styles.nav}>
        {[
          { id: 'home', icon: Home, label: 'Today' },
          { id: 'journal', icon: BookOpen, label: 'Journal' },
          { id: 'milestones', icon: Award, label: 'Milestones' },
          { id: 'growth', icon: TrendingUp, label: 'Growth' },
          { id: 'profile', icon: User, label: 'Profile' },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{ ...styles.navBtn, color: activeTab === tab.id ? '#10b981' : '#a8a29e' }}>
            <tab.icon size={20} />
            <span style={{ fontSize: '11px' }}>{tab.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}