import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, Clock, ArrowRight, BookOpen } from 'lucide-react';
import './Blogs.css';

const Blogs = () => {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();

  useEffect(() => {
    const q = query(collection(db, "blogs"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const blogsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setBlogs(blogsData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="blogs-root">
      <div className="blogs-main-grid">
        {loading ? (
          [1, 2, 3, 4, 5, 6].map(i => <div key={i} className="blog-shimmer-card"></div>)
        ) : blogs.length > 0 ? (
          blogs.map((blog, index) => (
            <motion.div 
              key={blog.id} 
              className="premium-blog-card"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              onClick={() => navigate(`/blog/${blog.slug || blog.id}`)}
              style={{ cursor: 'pointer' }}
            >
              <div className="card-img-wrap">
                <img src={blog.imageUrl} alt={blog.title} />
                <div className="card-overlay-tag">Insights</div>
              </div>
              
              <div className="card-content-box">
                <div className="card-meta-row">
                  <span><Calendar size={14} /> {new Date(blog.createdAt).toLocaleDateString()}</span>
                </div>
                
                <h3>{blog.title}</h3>
                <p className="card-para">
                  {blog.content || (blog.sections?.[0]?.passage?.substring(0, 120) + '...') || "No description available."}
                </p>
                
                <div className="card-footer-action">
                  Read Article <ArrowRight size={16} />
                </div>
              </div>
            </motion.div>
          ))
        ) : (
          <div className="empty-blogs">
            <h2>No stories found</h2>
            <p>Our writers are busy creating content. Check back soon!</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Blogs;
