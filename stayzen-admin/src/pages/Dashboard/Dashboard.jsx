import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './Dashboard.css';
import { db } from '../../firebase';
import { collection, onSnapshot, doc, query, orderBy, limit, where, getDocs } from 'firebase/firestore';
import { X, History, TrendingDown } from 'lucide-react';
import {
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    AreaChart, Area, Bar, ComposedChart, Cell,
    Radar, RadarChart, PolarGrid, PolarAngleAxis,
    PieChart, Pie, Sector
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import {
    Users,
    Building2,
    CalendarClock,
    CreditCard,
    MessageSquare,
    Settings,
    ArrowUpRight,
    Bell,
    ChevronRight,
    Activity,
    Rocket,
    LayoutGrid,
    Search,
    RefreshCw,
    TrendingUp,
    ShieldCheck,
    Globe,
    Zap
} from 'lucide-react';

const renderActiveShape = (props) => {
    const RADIAN = Math.PI / 180;
    const { cx, cy, midAngle, innerRadius, outerRadius, startAngle, endAngle, fill, payload, percent, value } = props;
    const sin = Math.sin(-RADIAN * midAngle);
    const cos = Math.cos(-RADIAN * midAngle);
    const sx = cx + (outerRadius + 10) * cos;
    const sy = cy + (outerRadius + 10) * sin;
    const mx = cx + (outerRadius + 30) * cos;
    const my = cy + (outerRadius + 30) * sin;
    const ex = mx + (cos >= 0 ? 1 : -1) * 22;
    const ey = my;
    const textAnchor = cos >= 0 ? 'start' : 'end';

    return (
        <g>
            <text x={cx} y={cy} dy={8} textAnchor="middle" fill={fill} style={{ fontSize: '18px', fontWeight: '900' }}>
                {payload.name}
            </text>
            <Sector
                cx={cx}
                cy={cy}
                innerRadius={innerRadius}
                outerRadius={outerRadius}
                startAngle={startAngle}
                endAngle={endAngle}
                fill={fill}
                stroke="none"
            />
            <Sector
                cx={cx}
                cy={cy}
                startAngle={startAngle}
                endAngle={endAngle}
                innerRadius={outerRadius + 6}
                outerRadius={outerRadius + 10}
                fill={fill}
                stroke="none"
            />
            <path d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`} stroke={fill} fill="none" />
            <circle cx={ex} cy={ey} r={2} fill={fill} stroke="none" />
            <text x={ex + (cos >= 0 ? 1 : -1) * 12} y={ey} textAnchor={textAnchor} fill="#333" style={{ fontSize: '14px', fontWeight: '700' }}>{`${value} Units`}</text>
            <text x={ex + (cos >= 0 ? 1 : -1) * 12} y={ey} dy={18} textAnchor={textAnchor} fill="#999" style={{ fontSize: '12px' }}>
                {`(${(percent * 100).toFixed(2)}%)`}
            </text>
        </g>
    );
};

const Dashboard = () => {
    const navigate = useNavigate();
    const [counts, setCounts] = useState({
        users: 0,
        properties: 0,
        pending: 0,
        bookingsCount: 0,
        revenue: 0,
        feedbackCount: 0
    });
    const [pendingBanks, setPendingBanks] = useState(0);
    const [recentBookings, setRecentBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeSector, setActiveSector] = useState(0);
    const [pieData, setPieData] = useState([]);
    const [financeData, setFinanceData] = useState([]);
    const [visitStats, setVisitStats] = useState({ vendors: 0, users: 0, google: 0 });
    const [yesterdayStats, setYesterdayStats] = useState({ google: 0 });
    const [historyModal, setHistoryModal] = useState({ open: false, type: '', title: '' });
    const [historicalData, setHistoricalData] = useState([]);
    const [isHistoryLoading, setIsHistoryLoading] = useState(false);

    useEffect(() => {
        setLoading(true);

        // 📊 Live Sharded Visit Analytics
        const today = new Date().toISOString().split('T')[0];
        const shardsRef = collection(db, 'analytics', 'visits', 'daily', today, 'shards');
        const unsubVisits = onSnapshot(shardsRef, (snapshot) => {
            let totalVendors = 0, totalUsers = 0, totalGoogle = 0;
            snapshot.forEach(d => { 
                const data = d.data();
                totalVendors += (data.vendors || 0); 
                totalUsers += (data.users || 0); 
                totalGoogle += (data.googleTraffic || 0);
            });
            setVisitStats({ vendors: totalVendors, users: totalUsers, google: totalGoogle });
        });

        // 📊 Yesterday's Analytics for Comparison
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split('T')[0];
        const yesterdayShardsRef = collection(db, 'analytics', 'visits', 'daily', yesterdayStr, 'shards');
        const unsubYesterday = onSnapshot(yesterdayShardsRef, (snapshot) => {
            let yGoogle = 0;
            snapshot.forEach(d => {
                const data = d.data();
                yGoogle += (data.googleTraffic || 0);
            });
            setYesterdayStats({ google: yGoogle });
        });

        // 🏦 Pending Bank Approvals Monitor (Phase 2)
        const unsubBanks = onSnapshot(
            query(collection(db, 'bank'), where('onboardingStatus', '==', 'Pending')),
            (snap) => {
                setPendingBanks(snap.size);
            }
        );

        // 📈 SYSTEM STATS — reads a single aggregate doc
        const unsubStats = onSnapshot(doc(db, 'analytics', 'global_stats'), (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data();
                setCounts(prev => ({
                    ...prev,
                    users: data.totalUsers || prev.users,
                    properties: data.totalProperties || prev.properties,
                    pending: data.pendingProperties || prev.pending,
                    revenue: data.totalRevenue || prev.revenue,
                    feedbackCount: data.totalFeedback || prev.feedbackCount,
                    bookingsCount: data.totalBookings || prev.bookingsCount,
                }));
                if (data.propertyTypes) {
                    const pData = Object.keys(data.propertyTypes).map((t, i) => ({
                        name: t, value: data.propertyTypes[t],
                        color: ['#45A194', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899'][i % 5]
                    }));
                    if (pData.length > 0) setPieData(pData);
                }
            } else {
                // ⚠️ Fallback
                const q1 = onSnapshot(query(collection(db, 'properties'), limit(200)), (snap) => {
                    const all = snap.docs.map(d => d.data());
                    const types = {};
                    let pending = 0;
                    all.forEach(p => { const t = p.type || 'Other'; types[t] = (types[t] || 0) + 1; if (p.status === 'Processing') pending++; });
                    const pData = Object.keys(types).map((t, i) => ({ name: t, value: types[t], color: ['#45A194', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899'][i % 5] }));
                    setPieData(pData.length > 0 ? pData : [{ name: 'System Ready', value: 1, color: '#45A194' }]);
                    setCounts(prev => ({ ...prev, properties: snap.size, pending }));
                });
                const q2 = onSnapshot(query(collection(db, 'users'), limit(500)), (snap) => {
                    const pendingUsers = snap.docs.filter(d => d.data().status === 'Pending').length;
                    setCounts(prev => ({ ...prev, users: snap.size, pendingUsers }));
                });
                const q3 = onSnapshot(query(collection(db, 'payments'), limit(100)), (snap) => {
                    const total = snap.docs.reduce((acc, d) => acc + (Number(d.data().amount) || 0), 0);
                    setCounts(prev => ({ ...prev, revenue: total }));
                });
                return () => { q1(); q2(); q3(); };
            }
        });

        // 🕒 RECENT BOOKINGS
        const bookingsQuery = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(5));
        const unsubBookings = onSnapshot(bookingsQuery, (snap) => {
            setRecentBookings(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        });

        setLoading(false);
        return () => { unsubVisits(); unsubBanks(); unsubStats(); unsubBookings(); unsubYesterday(); };
    }, []);

    const handleOpenHistory = async (type, title) => {
        setHistoryModal({ open: true, type, title });
        setIsHistoryLoading(true);
        
        try {
            const days = Array.from({ length: 7 }, (_, i) => {
                const d = new Date();
                d.setDate(d.getDate() - i);
                return d;
            });

            const results = await Promise.all(days.map(async (d, i) => {
                const dStr = d.toISOString().split('T')[0];
                const shardsRef = collection(db, 'analytics', 'visits', 'daily', dStr, 'shards');
                
                try {
                    const snap = await getDocs(shardsRef);
                    let count = 0;
                    snap.forEach(doc => {
                        const data = doc.data();
                        if (type === 'organic') count += (data.users || 0);
                        if (type === 'google') count += (data.googleTraffic || 0);
                    });
                    return { day: i === 0 ? 'Today' : i === 1 ? 'Yesterday' : dStr, val: count };
                } catch (e) {
                    return { day: dStr, val: 0 };
                }
            }));
            
            setHistoricalData(results);
        } catch (error) {
            console.error("Error fetching history:", error);
        } finally {
            setIsHistoryLoading(false);
        }
    };


    const metrics = [
        { label: 'Organic Traffic', val: visitStats.users, icon: <TrendingUp size={24} />, color: '#8b5cf6', trend: 'Direct', bg: '#f5f3ff', onClick: () => handleOpenHistory('organic', 'Organic Traffic History') },
        { label: 'Google Search', val: visitStats.google, icon: <Globe size={24} />, color: '#3b82f6', trend: `${yesterdayStats.google || 0} yesterday`, bg: '#eff6ff', onClick: () => handleOpenHistory('google', 'Google Search History') },
        { label: 'New Bookings', val: counts.bookingsCount, icon: <CalendarClock size={24} />, color: '#3b82f6', trend: '+8%', bg: '#f1f5fe' },
        { label: 'Properties', val: counts.properties, icon: <Building2 size={24} />, color: '#f59e0b', trend: '+4%', bg: '#fffaf1' },
        { label: 'Total Users', val: counts.users, icon: <Users size={24} />, color: '#8b5cf6', trend: '+15%', bg: '#f9f1ff' },
    ];

    return (
        <div className="Dashboard-premium-hq">
            {/* Header Area */}
            <div className="Dashboard-hq-header-panel">
                <div className="Dashboard-hq-welcome">
                    <h1>Szen Intelligence</h1>
                    <p>Advanced ecosystem monitoring and asset orchestration hub.</p>
                </div>
                <button className="Dashboard-hq-launch-btn" onClick={() => navigate('/properties')}>
                    <div className="Dashboard-btn-vial"><Rocket size={20} /></div>
                    <div className="Dashboard-btn-info">
                        <span className="Dashboard-btn-title">Control Center</span>
                        <span className="Dashboard-btn-subtitle">Manage {counts.properties} Assets</span>
                    </div>
                    <ChevronRight size={20} className="Dashboard-btn-arrow" />
                </button>
            </div>

            {/* Top Metrics - Updated to match the requested container style */}
            <div className="Dashboard-hq-metrics-row">
                {metrics.map((m, i) => (
                    <div key={i} className={`Dashboard-hq-stat-box ${m.onClick ? 'Dashboard-clickable' : ''}`} onClick={m.onClick}>
                        <div className="Dashboard-hq-stat-icon-wrap" style={{ backgroundColor: m.bg, color: m.color }}>
                            {m.icon}
                        </div>
                        <div className="Dashboard-hq-stat-body">
                            <span className="Dashboard-hq-stat-label">{m.label}</span>
                            <h2 className="Dashboard-hq-stat-value" style={{ color: m.color }}>{m.val}</h2>
                            <div className="Dashboard-hq-stat-footer">
                                <span className="Dashboard-hq-stat-trend" style={{ color: m.color }}><ArrowUpRight size={14} /> {m.trend}</span>
                                <span className="Dashboard-hq-stat-period">vs last period</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* History Modal */}
            <AnimatePresence>
                {historyModal.open && (
                    <div className="Dashboard-marketing-history-overlay" onClick={() => setHistoryModal({ open: false, type: '', title: '' })}>
                        <motion.div 
                            className="Dashboard-marketing-history-modal" 
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="Dashboard-modal-header">
                                <div className="Dashboard-title-area">
                                    <History size={20} />
                                    <h3>{historyModal.title}</h3>
                                </div>
                                <button className="Dashboard-close-btn" onClick={() => setHistoryModal({ open: false, type: '', title: '' })}>
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="Dashboard-modal-body">
                                {isHistoryLoading ? (
                                    <div className="Dashboard-loading-state">Analyzing historical shards...</div>
                                ) : (
                                    <div className="Dashboard-history-list">
                                        {historicalData.map((d, i) => (
                                            <div key={i} className="Dashboard-history-row">
                                                <div className="Dashboard-day-info">
                                                    <span className="Dashboard-day-name">{d.day}</span>
                                                </div>
                                                <div className="Dashboard-count-info">
                                                    <span className="Dashboard-count-val">{d.val}</span>
                                                    <span className="Dashboard-count-label">Actions</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="Dashboard-modal-footer">
                                <p>Last 7 days performance metrics generated in real-time.</p>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Graphs Section - "Another Method" */}
            <div className="Dashboard-hq-viz-grid">
                {/* Visual 1: Active Sector Sunburst (Another Method for Pie Charts) */}
                <div className="Dashboard-hq-viz-card Dashboard-portfolio">
                    <div className="Dashboard-viz-header">
                        <div className="Dashboard-viz-title">
                            <h3>Portfolio Sunburst</h3>
                            <p>Active asset mix & unit distribution</p>
                        </div>
                        <div className="Dashboard-viz-badge">{counts.properties} Units</div>
                    </div>
                    <div className="Dashboard-viz-body Dashboard-sunburst">
                        <ResponsiveContainer width="100%" height={350}>
                            <PieChart>
                                <Pie
                                    activeIndex={activeSector}
                                    activeShape={renderActiveShape}
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={70}
                                    outerRadius={95}
                                    dataKey="value"
                                    stroke="none"
                                    onMouseEnter={(_, index) => setActiveSector(index)}
                                    animationDuration={1500}
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Bottom Row: Intelligent Feeds */}
            <div className="Dashboard-hq-bottom-grid">
                <div className="Dashboard-hq-feed-card Dashboard-pulse">
                    <div className="Dashboard-feed-header">
                        <Activity size={18} />
                        <h3>Operational Pulse</h3>
                    </div>
                    <div className="Dashboard-feed-list">
                        {counts.pending > 0 && (
                            <div className="Dashboard-feed-row Dashboard-critical" onClick={() => navigate('/properties')}>
                                <div className="Dashboard-pulse-dot"></div>
                                <div className="Dashboard-feed-info">
                                    <span className="Dashboard-main">Property Blockage</span>
                                    <span className="Dashboard-sub">{counts.pending} Properties awaiting verification.</span>
                                </div>
                                <ChevronRight size={18} />
                            </div>
                        )}
                        {pendingBanks > 0 && (
                            <div className="Dashboard-feed-row Dashboard-warning" onClick={() => navigate('/bank-approvals')}>
                                <div className="Dashboard-pulse-dot Dashboard-cyan" style={{ background: '#06b6d4' }}></div>
                                <div className="Dashboard-feed-info">
                                    <span className="Dashboard-main">Settlement Block</span>
                                    <span className="Dashboard-sub">{pendingBanks} Vendors awaiting bank details verification.</span>
                                </div>
                                <ChevronRight size={18} />
                            </div>
                        )}
                        {counts.pendingUsers > 0 && (
                            <div className="Dashboard-feed-row Dashboard-warning" onClick={() => navigate('/users')}>
                                <div className="Dashboard-pulse-dot Dashboard-yellow"></div>
                                <div className="Dashboard-feed-info">
                                    <span className="Dashboard-main">User Onboarding</span>
                                    <span className="Dashboard-sub">{counts.pendingUsers} Managers awaiting account approval.</span>
                                </div>
                                <ChevronRight size={18} />
                            </div>
                        )}
                        <div className="Dashboard-feed-row">
                            <div className="Dashboard-dot Dashboard-blue"></div>
                            <div className="Dashboard-feed-info">
                                <span className="Dashboard-main">System Integrity</span>
                                <span className="Dashboard-sub">All database nodes are operational and performing at 100%.</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="Dashboard-hq-feed-card Dashboard-activity">
                    <div className="Dashboard-feed-header">
                        <LayoutGrid size={18} />
                        <h3>Recent Transitions</h3>
                    </div>
                    <div className="Dashboard-activity-stack">
                        {recentBookings.map((b, i) => (
                            <div key={i} className="Dashboard-activity-row">
                                <div className="Dashboard-activity-icon"><Building2 size={16} /></div>
                                <div className="Dashboard-activity-main">
                                    <span className="Dashboard-name">{b.propertyName}</span>
                                    <span className="Dashboard-date">{new Date(b.createdAt).toLocaleDateString()}</span>
                                </div>
                                <span className="Dashboard-status-pill">{b.status}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
