/**
 * PitWall Focus - Premium Issue Panel
 * 
 * Professional, modern UI with Atlassian-inspired design
 * Smooth animations, micro-interactions, and premium feel
 */
import React, { useState, useEffect, useCallback } from 'react';
import { invoke, view, rovo } from '@forge/bridge';

// ============================================================================
// DESIGN TOKENS - Atlassian-inspired professional palette
// ============================================================================
const tokens = {
  colors: {
    // Primary brand
    brand: '#0052CC',
    brandHover: '#0747A6',
    brandSubtle: '#E9F2FF',
    
    // Semantic colors
    success: '#216E4E',
    successBold: '#1F845A',
    successSubtle: '#DCFFF1',
    
    warning: '#974F0C',
    warningBold: '#E2B203',
    warningSubtle: '#FFF7D6',
    
    danger: '#AE2E24',
    dangerBold: '#CA3521',
    dangerSubtle: '#FFD5D2',
    
    discovery: '#5E4DB2',
    discoverySubtle: '#F3F0FF',
    
    // Neutrals
    text: '#172B4D',
    textSubtle: '#44546F',
    textSubtlest: '#626F86',
    
    background: '#FFFFFF',
    backgroundSunken: '#F7F8F9',
    backgroundHovered: '#F1F2F4',
    
    border: '#091E4224',
    borderBold: '#758195',
    
    // Special gradients
    flowActive: 'linear-gradient(135deg, #1F845A 0%, #216E4E 100%)',
    flowBuilding: 'linear-gradient(135deg, #E2B203 0%, #CF9F02 100%)',
    flowIdle: 'linear-gradient(135deg, #44546F 0%, #2C3E50 100%)',
  },
  
  shadows: {
    sm: '0 1px 3px rgba(9, 30, 66, 0.08)',
    md: '0 4px 8px rgba(9, 30, 66, 0.08), 0 0 1px rgba(9, 30, 66, 0.08)',
    lg: '0 8px 16px rgba(9, 30, 66, 0.12), 0 0 1px rgba(9, 30, 66, 0.08)',
    xl: '0 12px 24px rgba(9, 30, 66, 0.15), 0 0 1px rgba(9, 30, 66, 0.12)',
  },
  
  radius: {
    sm: '4px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    full: '9999px',
  },
  
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '20px',
    xxl: '24px',
  },
};

// ============================================================================
// GLOBAL STYLES & ANIMATIONS
// ============================================================================
const globalStyles = `
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }
  
  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.6; }
  }
  
  @keyframes shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  
  @keyframes gentleFloat {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-3px); }
  }
  
  @keyframes scaleIn {
    from { opacity: 0; transform: scale(0.95); }
    to { opacity: 1; transform: scale(1); }
  }
  
  @keyframes slideInRight {
    from { opacity: 0; transform: translateX(10px); }
    to { opacity: 1; transform: translateX(0); }
  }
  
  @keyframes timerTick {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.4; }
  }
`;

// ============================================================================
// REUSABLE COMPONENTS
// ============================================================================

// Loading skeleton
const Skeleton = ({ width = '100%', height = '20px', radius = tokens.radius.md }) => (
  <div style={{
    width,
    height,
    borderRadius: radius,
    background: 'linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)',
    backgroundSize: '200% 100%',
    animation: 'shimmer 1.5s infinite',
  }} />
);

// Icon button
const IconButton = ({ icon, onClick, label, variant = 'default' }) => {
  const [isHovered, setIsHovered] = useState(false);
  
  const variants = {
    default: {
      background: isHovered ? tokens.colors.backgroundHovered : 'transparent',
      color: tokens.colors.textSubtle,
    },
    primary: {
      background: isHovered ? tokens.colors.brandHover : tokens.colors.brand,
      color: '#fff',
    },
  };
  
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title={label}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '32px',
        height: '32px',
        border: 'none',
        borderRadius: tokens.radius.md,
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        fontSize: '16px',
        ...variants[variant],
      }}
    >
      {icon}
    </button>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================
function IssuePanel() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [testInput, setTestInput] = useState('');
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showAiTest, setShowAiTest] = useState(false);
  const [restoredContext, setRestoredContext] = useState(null); // Show restored context
  const [contextNotes, setContextNotes] = useState(''); // Notes to save with context
  const [currentIssueKey, setCurrentIssueKey] = useState(null); // Issue key from context
  
  // NEW: Issue context and What's Next
  const [issueContext, setIssueContext] = useState(null);
  const [whatsNext, setWhatsNext] = useState(null);
  const [loadingContext, setLoadingContext] = useState(false);
  const [loadingWhatsNext, setLoadingWhatsNext] = useState(false);
  
  // NEW: Live timer state
  const [sessionStartTime, setSessionStartTime] = useState(null);
  const [liveSeconds, setLiveSeconds] = useState(0);
  
  // Get issue key from Forge context on mount
  useEffect(() => {
    const getIssueContext = async () => {
      try {
        const context = await view.getContext();
        if (context?.extension?.issue?.key) {
          setCurrentIssueKey(context.extension.issue.key);
        }
      } catch (err) {
        console.log('Could not get issue context:', err);
      }
    };
    getIssueContext();
  }, []);
  
  // Live timer - increment every second when session is active
  useEffect(() => {
    if (!sessionStartTime) {
      setLiveSeconds(0);
      return;
    }
    
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - sessionStartTime) / 1000);
      setLiveSeconds(elapsed);
    }, 1000);
    
    return () => clearInterval(interval);
  }, [sessionStartTime]);
  
  // Toast notifications
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };
  
  // Data loading - now per-issue
  const loadStatus = useCallback(async () => {
    try {
      setLoading(true);
      // Pass issueKey to get per-issue flow state
      const result = await invoke('getFullPanelData', { issueKey: currentIssueKey });
      if (result.success) {
        setData(result.data);
        // RESTORE SESSION TIMER: If there's an active session, restore the startTime
        if (result.data.isSessionActive && result.data.sessionStartTime) {
          setSessionStartTime(result.data.sessionStartTime);
          // Also set initial liveSeconds so timer doesn't flash 00:00
          const elapsed = Math.floor((Date.now() - result.data.sessionStartTime) / 1000);
          setLiveSeconds(elapsed);
        } else {
          setSessionStartTime(null);
          setLiveSeconds(0);
        }
      } else {
        const fallback = await invoke('getFlowStatus', { issueKey: currentIssueKey });
        if (fallback.success) setData(fallback.data);
        else setError(result.error || fallback.error);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [currentIssueKey]); // Re-load when issue changes
  
  useEffect(() => {
    loadStatus();
    const interval = setInterval(loadStatus, 30000);
    return () => clearInterval(interval);
  }, [loadStatus]);
  
  // Handlers - now per-issue with INSTANT UI updates
  const handleToggleFlow = async (action) => {
    setActionLoading(action);
    
    // INSTANT UI UPDATE - Update UI immediately before backend call
    if (action === 'start') {
      setData(prev => ({
        ...prev,
        isSessionActive: true,
        isInFlow: false, // Building phase
        duration: 0,
      }));
      // START THE LIVE TIMER
      setSessionStartTime(Date.now());
      setLiveSeconds(0);
      showToast('🚦 Focus mode activated!');
    } else {
      // STOP THE LIVE TIMER
      setSessionStartTime(null);
      setLiveSeconds(0);
      setData(prev => ({
        ...prev,
        isSessionActive: false,
        isInFlow: false,
        duration: 0,
      }));
      // Show toast immediately, will update with time logged after backend responds
      showToast('🏁 Ending session...');
    }
    
    // Then call backend (don't wait for UI)
    try {
      const result = await invoke('toggleFlow', { action, issueKey: currentIssueKey });
      if (!result.success) {
        // Revert on error
        setSessionStartTime(null); // Reset timer on error
        showToast(result.error || 'Action failed', 'error');
        await loadStatus(); // Reload actual state
      } else if (action === 'start') {
        // Load issue context when starting focus
        loadIssueContext();
      } else if (action === 'stop') {
        // Show work logged message if time was logged
        if (result.workLogResult?.success) {
          showToast(`✅ ${result.sessionDuration}m logged to ${currentIssueKey}!`);
        } else {
          showToast('🏁 Great session!');
        }
        // Clear issue context
        setIssueContext(null);
      }
    } catch (err) {
      setSessionStartTime(null); // Reset timer on error
      showToast(err.message, 'error');
      await loadStatus(); // Reload actual state on error
    } finally {
      setActionLoading(null);
    }
  };
  
  // Load issue context (Auto-Context Capture)
  const loadIssueContext = async () => {
    if (!currentIssueKey) return;
    setLoadingContext(true);
    try {
      const result = await invoke('getIssueContext', { issueKey: currentIssueKey });
      if (result.success) {
        setIssueContext(result.context);
      }
    } catch (err) {
      console.log('Failed to load issue context:', err);
    } finally {
      setLoadingContext(false);
    }
  };
  
  // Load What's Next suggestions
  const loadWhatsNext = async () => {
    setLoadingWhatsNext(true);
    try {
      const result = await invoke('getWhatsNextSuggestions');
      if (result.success) {
        setWhatsNext(result);
      }
    } catch (err) {
      console.log('Failed to load suggestions:', err);
    } finally {
      setLoadingWhatsNext(false);
    }
  };
  
  // Load What's Next on mount
  useEffect(() => {
    if (currentIssueKey) {
      loadWhatsNext();
    }
  }, [currentIssueKey]);
  
  // Simulate a deflection (for demos/testing)
  const simulateDeflection = async () => {
    try {
      const result = await invoke('simulateDeflection', { issueKey: currentIssueKey });
      if (result.success) {
        showToast(result.message);
        // Update blocked count immediately
        setData(prev => ({
          ...prev,
          blockedCount: result.blockedCount,
        }));
      }
    } catch (err) {
      console.log('Failed to simulate deflection:', err);
    }
  };
  
  const handleSaveContext = async () => {
    setActionLoading('save');
    try {
      const result = await invoke('saveContext', { 
        notes: contextNotes,
        issueKey: currentIssueKey, // Pass the current issue key to fetch details
      });
      if (result.success) {
        const msg = result.captured?.commentsCount > 0 
          ? `💾 Saved! Captured ${result.captured.commentsCount} comments from this issue.`
          : '💾 Context saved successfully!';
        showToast(msg);
        setContextNotes(''); // Clear notes after saving
        await loadStatus();
      } else {
        showToast(result.error || 'Save failed', 'error');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };
  
  const handleRestoreContext = async () => {
    setActionLoading('restore');
    try {
      const result = await invoke('restoreContext');
      if (result.success && result.context) {
        // Show the restored context in a modal/card
        setRestoredContext(result.context);
        showToast('🔄 Context restored! See your notes below.');
        await loadStatus();
      } else {
        showToast(result.message || 'No context found', 'error');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setActionLoading(null);
    }
  };
  
  const handleTestAI = async () => {
    const message = testInput.trim() || 'Production server is down!';
    if (!testInput.trim()) setTestInput(message);
    
    setAiLoading(true);
    setAiResult(null);
    
    try {
      const result = await invoke('testAIClassification', { testMessage: message });
      if (result.success) {
        setAiResult(result.classification);
      } else {
        showToast(result.error || 'AI test failed', 'error');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAiLoading(false);
    }
  };
  
  // Formatting
  const formatDuration = (mins) => {
    const m = Math.floor(mins || 0);
    const s = Math.floor(((mins || 0) - m) * 60);
    return { minutes: m.toString().padStart(2, '0'), seconds: s.toString().padStart(2, '0') };
  };
  
  // ============================================================================
  // RENDER: Loading State
  // ============================================================================
  if (loading && !data) {
    return (
      <div style={styles.container}>
        <style>{globalStyles}</style>
        <div style={styles.loadingState}>
          <div style={styles.loadingIcon}>🏎️</div>
          <div style={styles.loadingText}>Starting engines...</div>
          <div style={styles.loadingBar}>
            <div style={styles.loadingBarFill} />
          </div>
        </div>
      </div>
    );
  }
  
  // ============================================================================
  // RENDER: Error State
  // ============================================================================
  if (error) {
    return (
      <div style={styles.container}>
        <style>{globalStyles}</style>
        <div style={styles.errorState}>
          <span style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</span>
          <h3 style={{ margin: '0 0 8px 0', color: tokens.colors.danger }}>Unable to load</h3>
          <p style={{ margin: '0 0 16px 0', color: tokens.colors.textSubtle, fontSize: '14px' }}>{error}</p>
          <button style={styles.button.primary} onClick={loadStatus}>
            Try Again
          </button>
        </div>
      </div>
    );
  }
  
  // ============================================================================
  // EXTRACT DATA
  // ============================================================================
  const {
    isInFlow,
    isSessionActive = false, // NEW: true when session started (even during building phase)
    duration = 0,
    blockedCount = 0,
    todayFlowFormatted = '0m',
    hasContext,
    timeSaved = 0,
  } = data || {};
  
  const totalTimeSaved = timeSaved || blockedCount * 23;
  const dollarValue = Math.round((totalTimeSaved / 60) * 60);
  
  // USE LIVE TIMER when session is active, otherwise use backend duration
  const displayMinutes = Math.floor(liveSeconds / 60);
  const displaySeconds = liveSeconds % 60;
  const time = sessionStartTime 
    ? { minutes: displayMinutes.toString().padStart(2, '0'), seconds: displaySeconds.toString().padStart(2, '0') }
    : formatDuration(duration);
  
  // Check if in deep flow (2+ minutes)
  const liveMinutes = liveSeconds / 60;
  const isInDeepFlow = sessionStartTime && liveMinutes >= 2;
  
  // Flow state - use live timer for real-time updates
  // idle: no session | building: session active but < 2min | active: session active and >= 2min
  const flowState = sessionStartTime 
    ? (isInDeepFlow ? 'active' : 'building') 
    : (isSessionActive ? (isInFlow ? 'active' : 'building') : 'idle');
  
  // Minutes remaining until protected
  const minutesUntilProtected = Math.max(0, 2 - Math.floor(liveMinutes));

  // ============================================================================
  // RENDER: Main UI
  // ============================================================================
  return (
    <div style={styles.container}>
      <style>{globalStyles}</style>
      
      {/* ======== TOAST NOTIFICATION ======== */}
      {toast && (
        <div style={{
          ...styles.toast,
          background: toast.type === 'error' ? tokens.colors.dangerSubtle : tokens.colors.successSubtle,
          borderColor: toast.type === 'error' ? tokens.colors.dangerBold : tokens.colors.successBold,
          color: toast.type === 'error' ? tokens.colors.danger : tokens.colors.success,
        }}>
          {toast.message}
        </div>
      )}
      
      {/* ======== HEADER ======== */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <div style={styles.logo}>
            <span style={{ fontSize: '24px' }}>🏎️</span>
          </div>
          <div>
            <h1 style={styles.headerTitle}>PitWall Focus</h1>
            <p style={styles.headerSubtitle}>Flow Protection System</p>
          </div>
        </div>
        <div style={{
          ...styles.statusIndicator,
          background: flowState === 'active' ? tokens.colors.successBold 
            : flowState === 'building' ? tokens.colors.warningBold 
            : tokens.colors.textSubtlest,
        }} />
      </header>
      
      {/* ======== FLOW STATUS CARD ======== */}
      <div style={{
        ...styles.flowCard,
        background: flowState === 'active' ? tokens.colors.flowActive
          : flowState === 'building' ? tokens.colors.flowBuilding
          : tokens.colors.flowIdle,
      }}>
        <div style={styles.flowCardContent}>
          <div style={styles.flowInfo}>
            <div style={styles.flowEmoji}>
              {flowState === 'active' ? '🏎️' : flowState === 'building' ? '🟡' : '🅿️'}
            </div>
            <div>
              <div style={styles.flowTitle}>
                {flowState === 'active' ? 'Deep Focus Active' 
                  : flowState === 'building' ? 'Building Flow...' 
                  : 'Ready to Focus'}
              </div>
              <div style={styles.flowSubtitle}>
                {flowState === 'active' ? '🟢 All non-urgent notifications blocked'
                  : flowState === 'building' ? `⏳ ${minutesUntilProtected} min until protected`
                  : 'Start a focus session to protect your flow'}
              </div>
            </div>
          </div>
          
          {(flowState === 'active' || flowState === 'building') && (
            <div style={styles.timer}>
              <div style={styles.timerLabel}>SESSION</div>
              <div style={styles.timerValue}>
                <span>{time.minutes}</span>
                <span style={styles.timerColon}>:</span>
                <span>{time.seconds}</span>
              </div>
            </div>
          )}
        </div>
        
        {flowState === 'active' && (
          <div style={styles.flowStripe} />
        )}
      </div>
      
      {/* ======== STATS GRID ======== */}
      <div style={styles.statsGrid}>
        {[
          { icon: '🛡️', value: blockedCount, label: 'Deflected', color: tokens.colors.brand, onClick: simulateDeflection, clickable: true },
          { icon: '⏱️', value: todayFlowFormatted, label: 'Focus Time', color: tokens.colors.successBold },
          { icon: '⚡', value: `${totalTimeSaved}m`, label: 'Time Saved', color: tokens.colors.warningBold },
          { icon: '💰', value: `$${dollarValue}`, label: 'Value', color: tokens.colors.discoverySubtle, textColor: tokens.colors.discovery },
        ].map((stat, i) => (
          <div 
            key={i} 
            style={{
              ...styles.statCard,
              cursor: stat.clickable ? 'pointer' : 'default',
              position: 'relative',
            }}
            onClick={stat.onClick}
            title={stat.clickable ? 'Click to simulate a deflection (demo)' : undefined}
          >
            <div style={styles.statIcon}>{stat.icon}</div>
            <div style={{...styles.statValue, color: stat.textColor || tokens.colors.text }}>{stat.value}</div>
            <div style={styles.statLabel}>{stat.label}</div>
            {stat.clickable && (
              <div style={{
                position: 'absolute',
                bottom: '2px',
                right: '2px',
                fontSize: '8px',
                color: tokens.colors.textSubtlest,
              }}>+</div>
            )}
          </div>
        ))}
      </div>
      
      {/* ======== WHAT'S NEXT - Smart Suggestions ======== */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <span style={styles.sectionIcon}>🎯</span>
          <span style={styles.sectionTitle}>What's Next</span>
          <button 
            onClick={loadWhatsNext} 
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: '14px',
              marginLeft: 'auto',
              color: tokens.colors.brand,
            }}
          >
            {loadingWhatsNext ? '...' : '🔄'}
          </button>
        </div>
        
        {loadingWhatsNext ? (
          <div style={{ textAlign: 'center', padding: '16px', color: tokens.colors.textSubtle }}>
            Loading suggestions...
          </div>
        ) : whatsNext?.suggestions?.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {whatsNext.suggestions.map((suggestion, idx) => (
              <div key={idx} style={{
                background: suggestion.type === 'urgent' ? tokens.colors.dangerSubtle 
                  : suggestion.type === 'continue' ? tokens.colors.successSubtle 
                  : tokens.colors.backgroundSunken,
                padding: '12px',
                borderRadius: tokens.radius.md,
                border: `1px solid ${suggestion.type === 'urgent' ? tokens.colors.dangerBold : tokens.colors.border}`,
              }}>
                <div style={{ 
                  fontSize: '13px', 
                  fontWeight: 600, 
                  marginBottom: '8px',
                  color: suggestion.type === 'urgent' ? tokens.colors.danger : tokens.colors.text,
                }}>
                  {suggestion.emoji} {suggestion.message}
                </div>
                {suggestion.issues?.map((issue, i) => (
                  <div key={i} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 0',
                    borderTop: i > 0 ? `1px solid ${tokens.colors.border}` : 'none',
                  }}>
                    <span style={{ 
                      fontFamily: 'monospace', 
                      fontSize: '11px', 
                      background: tokens.colors.backgroundHovered,
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontWeight: 600,
                    }}>
                      {issue.key}
                    </span>
                    <span style={{ fontSize: '12px', color: tokens.colors.text, flex: 1 }}>
                      {issue.summary?.slice(0, 40)}{issue.summary?.length > 40 ? '...' : ''}
                    </span>
                  </div>
                ))}
              </div>
            ))}
            <div style={{ fontSize: '11px', color: tokens.colors.textSubtlest, textAlign: 'center', marginTop: '4px' }}>
              {whatsNext.totalPending} pending issues • {whatsNext.urgentCount || 0} urgent
            </div>
          </div>
        ) : (
          <div style={{ 
            textAlign: 'center', 
            padding: '20px', 
            color: tokens.colors.textSubtle,
            background: tokens.colors.backgroundSunken,
            borderRadius: tokens.radius.md,
          }}>
            ✅ All caught up! No pending issues.
          </div>
        )}
      </section>
      
      {/* ======== ISSUE CONTEXT - Auto-captured when in focus ======== */}
      {(flowState === 'active' || flowState === 'building') && issueContext && (
        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <span style={styles.sectionIcon}>📋</span>
            <span style={styles.sectionTitle}>Issue Context</span>
          </div>
          
          <div style={{
            background: tokens.colors.backgroundSunken,
            padding: '12px',
            borderRadius: tokens.radius.md,
            fontSize: '13px',
          }}>
            {/* Issue Summary */}
            <div style={{ marginBottom: '12px' }}>
              <div style={{ fontWeight: 600, color: tokens.colors.text, marginBottom: '4px' }}>
                {currentIssueKey}: {issueContext.summary}
              </div>
              <div style={{ 
                display: 'flex', 
                gap: '8px', 
                flexWrap: 'wrap',
                marginTop: '4px',
              }}>
                <span style={{
                  fontSize: '11px',
                  background: tokens.colors.brand,
                  color: 'white',
                  padding: '2px 8px',
                  borderRadius: '10px',
                }}>
                  {issueContext.status}
                </span>
                {issueContext.priority && (
                  <span style={{
                    fontSize: '11px',
                    background: tokens.colors.warningSubtle,
                    color: tokens.colors.warning,
                    padding: '2px 8px',
                    borderRadius: '10px',
                  }}>
                    {issueContext.priority}
                  </span>
                )}
              </div>
            </div>
            
            {/* Last Activity Summary */}
            {issueContext.lastTimeSummary && (
              <div style={{
                background: tokens.colors.discoverySubtle,
                padding: '10px',
                borderRadius: tokens.radius.sm,
                marginBottom: '12px',
                borderLeft: `3px solid ${tokens.colors.discovery}`,
              }}>
                <div style={{ fontSize: '11px', color: tokens.colors.discovery, fontWeight: 600, marginBottom: '4px' }}>
                  📌 WHERE YOU LEFT OFF
                </div>
                <div style={{ fontSize: '12px', color: tokens.colors.text }}>
                  {issueContext.lastTimeSummary}
                </div>
              </div>
            )}
            
            {/* Recent Comments */}
            {issueContext.comments?.length > 0 && (
              <div style={{ marginBottom: '12px' }}>
                <div style={{ fontSize: '11px', color: tokens.colors.textSubtle, fontWeight: 600, marginBottom: '6px' }}>
                  💬 RECENT COMMENTS
                </div>
                {issueContext.comments.slice(-2).map((comment, i) => (
                  <div key={i} style={{
                    fontSize: '12px',
                    padding: '8px',
                    background: 'white',
                    borderRadius: tokens.radius.sm,
                    marginBottom: '4px',
                  }}>
                    <span style={{ fontWeight: 600 }}>{comment.author}:</span>{' '}
                    {comment.body?.slice(0, 80)}{comment.body?.length > 80 ? '...' : ''}
                  </div>
                ))}
              </div>
            )}
            
            {/* Linked Issues */}
            {issueContext.linkedIssues?.length > 0 && (
              <div>
                <div style={{ fontSize: '11px', color: tokens.colors.textSubtle, fontWeight: 600, marginBottom: '6px' }}>
                  🔗 LINKED ISSUES
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {issueContext.linkedIssues.slice(0, 3).map((link, i) => (
                    <span key={i} style={{
                      fontSize: '11px',
                      background: tokens.colors.backgroundHovered,
                      padding: '4px 8px',
                      borderRadius: '4px',
                    }}>
                      {link.key}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
      
      {/* ======== FLOW CONTROLS ======== */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <span style={styles.sectionIcon}>🎮</span>
          <span style={styles.sectionTitle}>Flow Controls</span>
        </div>
        
        <div style={styles.buttonGroup}>
          {flowState === 'idle' ? (
            <button
              style={{
                ...styles.button.primary,
                opacity: actionLoading === 'start' ? 0.7 : 1,
              }}
              onClick={() => handleToggleFlow('start')}
              disabled={actionLoading}
            >
              {actionLoading === 'start' ? (
                <span style={{ animation: 'pulse 1s infinite' }}>Starting...</span>
              ) : (
                <>
                  <span style={styles.buttonIcon}>🚦</span>
                  Start Focus Mode
                </>
              )}
            </button>
          ) : (
            <button
              style={{
                ...styles.button.warning,
                opacity: actionLoading === 'stop' ? 0.7 : 1,
              }}
              onClick={() => handleToggleFlow('stop')}
              disabled={actionLoading}
            >
              {actionLoading === 'stop' ? (
                <span style={{ animation: 'pulse 1s infinite' }}>Ending...</span>
              ) : (
                <>
                  <span style={styles.buttonIcon}>🏁</span>
                  End Session
                </>
              )}
            </button>
          )}
        </div>
        
        {/* ======== ASK PITWALL (Level 3: Rovo Integration) ======== */}
        <button
          style={{
            ...styles.button.discovery,
            width: '100%',
            marginTop: tokens.spacing.sm,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
          onClick={async () => {
            try {
              // Try the rovo bridge API first
              if (typeof rovo !== 'undefined' && rovo.requestAgentConversation) {
                await rovo.requestAgentConversation({
                  agentId: 'pitwall-focus-agent',
                  initialMessage: currentIssueKey 
                    ? `I'm working on issue ${currentIssueKey}. Check my flow status and help me stay focused.`
                    : 'Check my flow status and help me start a focus session.',
                });
              } else if (typeof rovo !== 'undefined' && rovo.open) {
                // Fallback to rovo.open
                await rovo.open({
                  agentId: 'pitwall-focus-agent',
                  message: currentIssueKey 
                    ? `I'm working on issue ${currentIssueKey}. Check my flow status.`
                    : 'Check my flow status.',
                });
              } else {
                // Direct navigation fallback - open Rovo in new context
                showToast('💡 Open Rovo Chat from the top navigation and search for "PitWall Race Engineer"', 'info');
              }
            } catch (err) {
              // Rovo might not be available in all environments
              console.log('Rovo integration error:', err);
              showToast('💡 Open Rovo Chat from the top navigation bar and search for "PitWall Race Engineer"', 'info');
            }
          }}
        >
          <span style={{ fontSize: '16px' }}>✨</span>
          Ask PitWall Engineer
        </button>
      </section>
      
      {/* ======== CONTEXT MANAGER ======== */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <span style={styles.sectionIcon}>💾</span>
          <span style={styles.sectionTitle}>Context Manager</span>
        </div>
        
        {hasContext ? (
          <div style={styles.contextCard}>
            <div style={styles.contextBadge}>
              <span>✨</span>
              <span>Saved Context Available</span>
            </div>
            <p style={styles.contextText}>
              Your previous work context is saved. Restore it to continue where you left off.
            </p>
            <div style={styles.buttonRow}>
              <button
                style={{
                  ...styles.button.success,
                  flex: 1,
                  opacity: actionLoading === 'restore' ? 0.7 : 1,
                }}
                onClick={handleRestoreContext}
                disabled={actionLoading}
              >
                <span style={styles.buttonIcon}>🔄</span>
                Restore
              </button>
              <button
                style={{ ...styles.button.subtle, flex: 1 }}
                onClick={handleSaveContext}
                disabled={actionLoading}
              >
                <span style={styles.buttonIcon}>💾</span>
                Save New
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing.sm }}>
            <textarea
              value={contextNotes}
              onChange={(e) => setContextNotes(e.target.value)}
              placeholder="What are you working on? (e.g., 'Fixing login bug on line 234, checking auth.js')"
              style={{
                width: '100%',
                minHeight: '80px',
                padding: tokens.spacing.md,
                borderRadius: tokens.radius.md,
                border: `1px solid ${tokens.colors.border}`,
                fontSize: '14px',
                fontFamily: 'inherit',
                resize: 'vertical',
                outline: 'none',
                transition: 'border-color 0.2s ease',
              }}
              onFocus={(e) => e.target.style.borderColor = tokens.colors.brand}
              onBlur={(e) => e.target.style.borderColor = tokens.colors.border}
            />
            <button
              style={{
                ...styles.button.primary,
                width: '100%',
                opacity: actionLoading === 'save' ? 0.7 : 1,
              }}
              onClick={handleSaveContext}
              disabled={actionLoading}
            >
              <span style={styles.buttonIcon}>💾</span>
              Save Context & Notes
            </button>
          </div>
        )}
        
        {/* ======== RESTORED CONTEXT DISPLAY ======== */}
        {restoredContext && (
          <div style={{
            marginTop: tokens.spacing.md,
            padding: tokens.spacing.lg,
            background: 'linear-gradient(135deg, #E3FCEF 0%, #DCFFF1 100%)',
            borderRadius: tokens.radius.lg,
            border: `2px solid ${tokens.colors.successBold}`,
            animation: 'fadeIn 0.3s ease',
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: tokens.spacing.md,
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: tokens.spacing.sm,
                fontWeight: '600',
                color: tokens.colors.success,
              }}>
                <span>📝</span>
                <span>Your Restored Context</span>
              </div>
              <button
                onClick={() => setRestoredContext(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '18px',
                  opacity: 0.6,
                }}
                title="Dismiss"
              >
                ✕
              </button>
            </div>
            
            {/* Issue Details - Auto-captured */}
            {restoredContext.issueDetails && (
              <div style={{
                background: 'white',
                padding: tokens.spacing.md,
                borderRadius: tokens.radius.md,
                marginBottom: tokens.spacing.sm,
                border: `1px solid ${tokens.colors.border}`,
              }}>
                <div style={{ fontWeight: '600', color: tokens.colors.text, marginBottom: '8px' }}>
                  🎫 {restoredContext.issueDetails.key}: {restoredContext.issueDetails.summary}
                </div>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12px', color: tokens.colors.textSubtle }}>
                  <span>Status: <strong>{restoredContext.issueDetails.status}</strong></span>
                  <span>Priority: <strong>{restoredContext.issueDetails.priority}</strong></span>
                  <span>Assignee: <strong>{restoredContext.issueDetails.assignee}</strong></span>
                </div>
              </div>
            )}
            
            {/* Your Notes */}
            {restoredContext.notes && (
              <div style={{
                background: 'white',
                padding: tokens.spacing.md,
                borderRadius: tokens.radius.md,
                marginBottom: tokens.spacing.sm,
                fontSize: '14px',
                lineHeight: '1.5',
                color: tokens.colors.text,
                border: `1px solid ${tokens.colors.border}`,
              }}>
                <strong>📋 Your Notes:</strong><br/>
                <span style={{ whiteSpace: 'pre-wrap' }}>{restoredContext.notes}</span>
              </div>
            )}
            
            {/* Recent Comments - Auto-captured */}
            {restoredContext.recentComments && restoredContext.recentComments.length > 0 && (
              <div style={{
                background: 'white',
                padding: tokens.spacing.md,
                borderRadius: tokens.radius.md,
                marginBottom: tokens.spacing.sm,
                border: `1px solid ${tokens.colors.border}`,
              }}>
                <strong style={{ color: tokens.colors.text }}>💬 Recent Comments (Auto-captured):</strong>
                <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {restoredContext.recentComments.map((comment, idx) => (
                    <div key={idx} style={{
                      padding: '8px',
                      background: tokens.colors.backgroundSunken,
                      borderRadius: tokens.radius.sm,
                      fontSize: '13px',
                    }}>
                      <div style={{ fontWeight: '500', color: tokens.colors.text, marginBottom: '4px' }}>
                        {comment.author}
                      </div>
                      <div style={{ color: tokens.colors.textSubtle, lineHeight: '1.4' }}>
                        {comment.body?.substring(0, 200)}{comment.body?.length > 200 ? '...' : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: tokens.spacing.sm,
              fontSize: '12px',
              color: tokens.colors.textSubtle,
              marginBottom: tokens.spacing.sm,
            }}>
              {restoredContext.savedAt && (
                <span style={{
                  background: 'white',
                  padding: '4px 8px',
                  borderRadius: tokens.radius.sm,
                }}>
                  🕐 Saved: {new Date(restoredContext.savedAt).toLocaleString()}
                </span>
              )}
              {restoredContext.flowDuration > 0 && (
                <span style={{
                  background: 'white',
                  padding: '4px 8px',
                  borderRadius: tokens.radius.sm,
                }}>
                  ⏱️ Flow time: {Math.round(restoredContext.flowDuration)}m
                </span>
              )}
            </div>
            
            <div style={{
              padding: tokens.spacing.sm,
              background: 'rgba(0, 135, 90, 0.1)',
              borderRadius: tokens.radius.sm,
              fontSize: '13px',
              color: tokens.colors.success,
              textAlign: 'center',
            }}>
              ✨ Context restored! You saved ~23 minutes of recovery time.
            </div>
          </div>
        )}
      </section>
      
      {/* ======== AI TEST (Expandable) ======== */}
      <section style={styles.section}>
        <button
          style={styles.expandableHeader}
          onClick={() => setShowAiTest(!showAiTest)}
        >
          <span style={styles.sectionIcon}>🤖</span>
          <span style={styles.sectionTitle}>Rovo AI Filter Test</span>
          <span style={{
            ...styles.expandArrow,
            transform: showAiTest ? 'rotate(180deg)' : 'rotate(0deg)',
          }}>
            ▾
          </span>
        </button>
        
        {showAiTest && (
          <div style={styles.aiPanel}>
            {/* Rovo Badge */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '12px',
              padding: '8px 12px',
              background: 'linear-gradient(135deg, #5E4DB2 0%, #8777D9 100%)',
              borderRadius: tokens.radius.md,
              color: '#fff',
            }}>
              <span>✨</span>
              <span style={{ fontSize: '12px', fontWeight: 600 }}>Powered by Atlassian Rovo AI</span>
            </div>
            
            <div style={styles.inputWrapper}>
              <input
                type="text"
                style={styles.input}
                placeholder="Enter a notification to test..."
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleTestAI()}
              />
            </div>
            
            <button
              style={{
                ...styles.button.discovery,
                width: '100%',
                marginTop: '8px',
                opacity: aiLoading ? 0.7 : 1,
              }}
              onClick={handleTestAI}
              disabled={aiLoading}
            >
              {aiLoading ? '🔄 Rovo Analyzing...' : '🧪 Test with Rovo AI'}
            </button>
            
            {aiResult && (
              <div style={{
                ...styles.aiResult,
                background: aiResult.isUrgent ? tokens.colors.dangerSubtle : tokens.colors.successSubtle,
                borderColor: aiResult.isUrgent ? tokens.colors.dangerBold : tokens.colors.successBold,
              }}>
                <div style={styles.aiResultHeader}>
                  <span style={{ fontSize: '20px' }}>
                    {aiResult.isUrgent ? '🚨' : '🛡️'}
                  </span>
                  <span style={{
                    ...styles.aiResultTitle,
                    color: aiResult.isUrgent ? tokens.colors.danger : tokens.colors.success,
                  }}>
                    {aiResult.isUrgent ? 'URGENT - Would Pass Through' : 'Non-Urgent - Would Block'}
                  </span>
                </div>
                
                <div style={styles.aiResultMeta}>
                  <span style={{
                    ...styles.aiTag,
                    background: aiResult.isUrgent ? tokens.colors.dangerBold : tokens.colors.successBold,
                  }}>
                    {aiResult.decision}
                  </span>
                  <span style={styles.aiConfidence}>
                    {Math.round(aiResult.confidence * 100)}% confidence
                  </span>
                  {/* Show which AI was used */}
                  <span style={{
                    padding: '2px 8px',
                    borderRadius: tokens.radius.full,
                    background: '#5E4DB2',
                    color: '#fff',
                    fontSize: '10px',
                    fontWeight: 600,
                  }}>
                    {aiResult.method === 'rovo-ai' ? '✨ ROVO' : aiResult.method === 'ai' ? 'GEMINI' : 'KEYWORD'}
                  </span>
                </div>
                
                <p style={styles.aiReason}>{aiResult.reason}</p>
              </div>
            )}
          </div>
        )}
      </section>
      
      {/* ======== FOOTER ======== */}
      <footer style={styles.footer}>
        <div style={styles.footerDivider} />
        <p style={styles.footerText}>🏆 Every developer deserves a Race Engineer</p>
      </footer>
    </div>
  );
}

// ============================================================================
// STYLES
// ============================================================================
const styles = {
  container: {
    padding: tokens.spacing.lg,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    background: tokens.colors.backgroundSunken,
    minHeight: '100%',
    boxSizing: 'border-box',
  },
  
  // Loading
  loadingState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '60px 20px',
    animation: 'fadeIn 0.3s ease',
  },
  loadingIcon: {
    fontSize: '48px',
    marginBottom: '16px',
    animation: 'gentleFloat 2s ease-in-out infinite',
  },
  loadingText: {
    fontSize: '14px',
    fontWeight: 500,
    color: tokens.colors.textSubtle,
    marginBottom: '16px',
  },
  loadingBar: {
    width: '120px',
    height: '4px',
    background: tokens.colors.backgroundHovered,
    borderRadius: tokens.radius.full,
    overflow: 'hidden',
  },
  loadingBarFill: {
    width: '30%',
    height: '100%',
    background: tokens.colors.brand,
    animation: 'shimmer 1s ease-in-out infinite',
  },
  
  // Error
  errorState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px 20px',
    textAlign: 'center',
    animation: 'fadeIn 0.3s ease',
  },
  
  // Toast
  toast: {
    position: 'fixed',
    top: '12px',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '10px 20px',
    borderRadius: tokens.radius.md,
    border: '1px solid',
    fontSize: '13px',
    fontWeight: 600,
    zIndex: 1000,
    animation: 'scaleIn 0.2s ease',
    boxShadow: tokens.shadows.lg,
  },
  
  // Header
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: tokens.spacing.lg,
    animation: 'fadeIn 0.3s ease',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  logo: {
    width: '40px',
    height: '40px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: tokens.colors.background,
    borderRadius: tokens.radius.lg,
    boxShadow: tokens.shadows.sm,
  },
  headerTitle: {
    margin: 0,
    fontSize: '16px',
    fontWeight: 700,
    color: tokens.colors.text,
    letterSpacing: '-0.3px',
  },
  headerSubtitle: {
    margin: '2px 0 0 0',
    fontSize: '11px',
    fontWeight: 500,
    color: tokens.colors.textSubtlest,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  statusIndicator: {
    width: '10px',
    height: '10px',
    borderRadius: tokens.radius.full,
    boxShadow: '0 0 0 3px rgba(255,255,255,0.8)',
  },
  
  // Flow Card
  flowCard: {
    position: 'relative',
    borderRadius: tokens.radius.xl,
    padding: tokens.spacing.xl,
    marginBottom: tokens.spacing.lg,
    color: '#fff',
    overflow: 'hidden',
    boxShadow: tokens.shadows.lg,
    animation: 'fadeIn 0.4s ease',
  },
  flowCardContent: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  flowInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  flowEmoji: {
    fontSize: '36px',
    textShadow: '0 2px 8px rgba(0,0,0,0.2)',
  },
  flowTitle: {
    fontSize: '18px',
    fontWeight: 700,
    marginBottom: '4px',
  },
  flowSubtitle: {
    fontSize: '12px',
    opacity: 0.9,
  },
  timer: {
    textAlign: 'right',
  },
  timerLabel: {
    fontSize: '9px',
    fontWeight: 700,
    letterSpacing: '1.5px',
    opacity: 0.7,
    marginBottom: '4px',
  },
  timerValue: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '2px',
    fontSize: '32px',
    fontWeight: 700,
    fontFamily: '"SF Mono", Monaco, Consolas, monospace',
    textShadow: '0 2px 8px rgba(0,0,0,0.2)',
  },
  timerColon: {
    animation: 'timerTick 1s step-end infinite',
  },
  flowStripe: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '4px',
    background: 'repeating-linear-gradient(90deg, #fff 0 10px, transparent 10px 20px)',
    opacity: 0.4,
  },
  
  // Stats Grid
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.lg,
    animation: 'fadeIn 0.5s ease',
  },
  statCard: {
    background: tokens.colors.background,
    borderRadius: tokens.radius.lg,
    padding: '14px 8px',
    textAlign: 'center',
    boxShadow: tokens.shadows.sm,
    border: `1px solid ${tokens.colors.border}`,
    transition: 'transform 0.2s, box-shadow 0.2s',
  },
  statIcon: {
    fontSize: '18px',
    marginBottom: '6px',
  },
  statValue: {
    fontSize: '18px',
    fontWeight: 700,
    color: tokens.colors.text,
    marginBottom: '2px',
  },
  statLabel: {
    fontSize: '9px',
    fontWeight: 600,
    color: tokens.colors.textSubtlest,
    textTransform: 'uppercase',
    letterSpacing: '0.3px',
  },
  
  // Section
  section: {
    marginBottom: tokens.spacing.md,
    animation: 'fadeIn 0.5s ease',
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  sectionIcon: {
    fontSize: '14px',
  },
  sectionTitle: {
    fontSize: '11px',
    fontWeight: 700,
    color: tokens.colors.textSubtle,
    textTransform: 'uppercase',
    letterSpacing: '0.8px',
    flex: 1,
  },
  
  // Expandable
  expandableHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    width: '100%',
    padding: '10px 12px',
    border: `1px solid ${tokens.colors.border}`,
    borderRadius: tokens.radius.md,
    background: tokens.colors.background,
    cursor: 'pointer',
    transition: 'background 0.15s',
  },
  expandArrow: {
    fontSize: '10px',
    color: tokens.colors.textSubtlest,
    transition: 'transform 0.2s ease',
  },
  
  // Buttons
  button: {
    primary: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: tokens.spacing.sm,
      width: '100%',
      padding: '12px 16px',
      border: 'none',
      borderRadius: tokens.radius.md,
      background: tokens.colors.brand,
      color: '#fff',
      fontSize: '13px',
      fontWeight: 600,
      cursor: 'pointer',
      transition: 'all 0.15s ease',
      boxShadow: '0 2px 4px rgba(0, 82, 204, 0.2)',
    },
    warning: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: tokens.spacing.sm,
      width: '100%',
      padding: '12px 16px',
      border: 'none',
      borderRadius: tokens.radius.md,
      background: tokens.colors.warningBold,
      color: tokens.colors.text,
      fontSize: '13px',
      fontWeight: 600,
      cursor: 'pointer',
      transition: 'all 0.15s ease',
    },
    success: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: tokens.spacing.sm,
      padding: '12px 16px',
      border: 'none',
      borderRadius: tokens.radius.md,
      background: tokens.colors.successBold,
      color: '#fff',
      fontSize: '13px',
      fontWeight: 600,
      cursor: 'pointer',
      transition: 'all 0.15s ease',
    },
    subtle: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: tokens.spacing.sm,
      padding: '12px 16px',
      border: `1px solid ${tokens.colors.border}`,
      borderRadius: tokens.radius.md,
      background: tokens.colors.background,
      color: tokens.colors.text,
      fontSize: '13px',
      fontWeight: 600,
      cursor: 'pointer',
      transition: 'all 0.15s ease',
    },
    discovery: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: tokens.spacing.sm,
      padding: '12px 16px',
      border: 'none',
      borderRadius: tokens.radius.md,
      background: tokens.colors.discovery,
      color: '#fff',
      fontSize: '13px',
      fontWeight: 600,
      cursor: 'pointer',
      transition: 'all 0.15s ease',
    },
  },
  buttonGroup: {
    display: 'flex',
    gap: tokens.spacing.sm,
  },
  buttonRow: {
    display: 'flex',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.md,
  },
  buttonIcon: {
    fontSize: '14px',
  },
  
  // Context Card
  contextCard: {
    padding: tokens.spacing.lg,
    borderRadius: tokens.radius.lg,
    background: tokens.colors.successSubtle,
    border: `1px solid ${tokens.colors.successBold}30`,
  },
  contextBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '4px 12px',
    borderRadius: tokens.radius.full,
    background: tokens.colors.successBold,
    color: '#fff',
    fontSize: '11px',
    fontWeight: 700,
    marginBottom: tokens.spacing.sm,
  },
  contextText: {
    margin: 0,
    fontSize: '13px',
    color: tokens.colors.success,
    lineHeight: 1.5,
  },
  
  // AI Panel
  aiPanel: {
    padding: tokens.spacing.md,
    marginTop: tokens.spacing.sm,
    borderRadius: tokens.radius.md,
    background: tokens.colors.background,
    border: `1px solid ${tokens.colors.border}`,
    animation: 'scaleIn 0.2s ease',
  },
  inputWrapper: {
    position: 'relative',
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    border: `1px solid ${tokens.colors.border}`,
    borderRadius: tokens.radius.md,
    fontSize: '13px',
    outline: 'none',
    transition: 'border-color 0.15s, box-shadow 0.15s',
    boxSizing: 'border-box',
  },
  aiResult: {
    marginTop: tokens.spacing.md,
    padding: tokens.spacing.md,
    borderRadius: tokens.radius.md,
    border: '1px solid',
    animation: 'scaleIn 0.2s ease',
  },
  aiResultHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  aiResultTitle: {
    fontSize: '13px',
    fontWeight: 700,
  },
  aiResultMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    marginBottom: tokens.spacing.sm,
  },
  aiTag: {
    padding: '3px 8px',
    borderRadius: tokens.radius.sm,
    color: '#fff',
    fontSize: '10px',
    fontWeight: 700,
    textTransform: 'uppercase',
  },
  aiConfidence: {
    fontSize: '11px',
    color: tokens.colors.textSubtle,
  },
  aiReason: {
    margin: 0,
    fontSize: '12px',
    color: tokens.colors.textSubtle,
    lineHeight: 1.5,
  },
  
  // Footer
  footer: {
    marginTop: tokens.spacing.xl,
    animation: 'fadeIn 0.6s ease',
  },
  footerDivider: {
    height: '1px',
    background: `linear-gradient(90deg, transparent, ${tokens.colors.border}, transparent)`,
    marginBottom: tokens.spacing.md,
  },
  footerText: {
    margin: 0,
    textAlign: 'center',
    fontSize: '11px',
    color: tokens.colors.textSubtlest,
  },
};

export default IssuePanel;
