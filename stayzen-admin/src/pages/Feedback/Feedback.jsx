import React, { useState, useEffect } from 'react';
import './Feedback.css';
import { db } from '../../firebase';
import { collection, query, onSnapshot, orderBy, doc, deleteDoc } from 'firebase/firestore';

const Feedback = () => {
    const [feedbacks, setFeedbacks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        const q = query(collection(db, 'feedback'), orderBy('createdAt', 'desc'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setFeedbacks(data);
            setLoading(false);
        }, (error) => {
            console.error("Feedback Fetch Error:", error);
            setFeedbacks([]);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const handleDelete = async (id) => {
        if (window.confirm('Are you sure you want to delete this feedback?')) {
            try {
                await deleteDoc(doc(db, 'feedback', id));
            } catch (error) {
                console.error("Delete Error:", error);
            }
        }
    };

    const filteredFeedback = feedbacks.filter(f =>
        f.userName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.message?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.userEmail?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="Feedback-feedback-page">
            <div className="Feedback-page-header">
                <div className="Feedback-header-info">
                    <h1>User Feedback</h1>
                    <p>Review and manage ratings and comments from app users.</p>
                </div>
                <div className="Feedback-search-box">
                    <input
                        type="text"
                        placeholder="Search feedback..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            <div className="Feedback-feedback-stats">
                <div className="Feedback-stat-card">
                    <h3>Total Feedbacks</h3>
                    <span>{feedbacks.length}</span>
                </div>
                <div className="Feedback-stat-card">
                    <h3>Avg. Rating</h3>
                    <span>
                        {feedbacks.length > 0
                            ? (feedbacks.reduce((acc, curr) => acc + (curr.rating || 0), 0) / feedbacks.length).toFixed(1)
                            : '0.0'} / 5.0
                    </span>
                </div>
            </div>

            <div className="Feedback-feedback-grid">
                {loading ? (
                    <div className="Feedback-loading-state">Loading feedbacks...</div>
                ) : (
                    filteredFeedback.map(fb => (
                        <div key={fb.id} className="Feedback-feedback-card">
                            <div className="Feedback-fb-card-header">
                                <div className="Feedback-user-info">
                                    <h4>{fb.userName || 'Anonymous'}</h4>
                                    <span>{fb.userEmail || 'No email provided'}</span>
                                </div>
                                <div className="Feedback-rating-badge">
                                    {'⭐'.repeat(fb.rating || 0)}
                                </div>
                            </div>
                            <div className="Feedback-fb-content">
                                <p>"{fb.message}"</p>
                            </div>
                            <div className="Feedback-fb-footer">
                                <span className="Feedback-date">{new Date(fb.createdAt).toLocaleDateString()}</span>
                                <button className="Feedback-delete-btn" onClick={() => handleDelete(fb.id)}>Delete</button>
                            </div>
                        </div>
                    ))
                )}
                {!loading && filteredFeedback.length === 0 && (
                    <div className="Feedback-empty-state">No feedback found.</div>
                )}
            </div>
        </div>
    );
};

export default Feedback;
