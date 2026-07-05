import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { motion } from 'framer-motion';
import { ArrowLeft, Clock, Calendar, Share2 } from 'lucide-react';
import './BlogDetails.css';

const BlogDetails = () => {
  const { slug } = useParams();
  const [blog, setBlog] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBlog = async () => {
      try {
        const q = query(collection(db, "blogs"), where("slug", "==", slug));
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
          const docData = querySnapshot.docs[0];
          setBlog({ id: docData.id, ...docData.data() });
        } else {
          const docRef = doc(db, "blogs", slug);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.slug) window.history.replaceState(null, '', `/blog/${data.slug}`);
            setBlog({ id: docSnap.id, ...data });
          }
        }
      } catch (error) {
        console.error("Error fetching blog:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchBlog();
  }, [slug]);

  // SEO Update
  useEffect(() => {
    if (blog) {
      // Set Document Title
      document.title = blog.metaTitle || `${blog.title} | StayZen Blog`;
      
      // Set Description
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute('content', blog.metaDescription || (blog.sections?.[0]?.passage?.substring(0, 160) || "StayZen Blog Insights"));
      } else {
        const newMeta = document.createElement('meta');
        newMeta.name = "description";
        newMeta.content = blog.metaDescription || (blog.sections?.[0]?.passage?.substring(0, 160) || "StayZen Blog Insights");
        document.head.appendChild(newMeta);
      }

      // Set Keywords
      const metaKeywords = document.querySelector('meta[name="keywords"]');
      if (metaKeywords) {
        metaKeywords.setAttribute('content', blog.metaKeywords || "pg, accommodation, stayzen, rental");
      } else {
        const newMeta = document.createElement('meta');
        newMeta.name = "keywords";
        newMeta.content = blog.metaKeywords || "pg, accommodation, stayzen, rental";
        document.head.appendChild(newMeta);
      }
    }
    
    // Cleanup on unmount
    return () => {
      document.title = "StayZen | Modern PG Solutions";
    };
  }, [blog]);

  if (loading) {
    return (
      <div className="blog-details-loading">
        <div className="shimmer-hero"></div>
        <div className="shimmer-body"></div>
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="blog-not-found">
        <h2>Blog not found</h2>
        <Link to="/blogs" className="back-link"><ArrowLeft size={18} /> Back to Blogs</Link>
      </div>
    );
  }

  // const readTime = Math.max(1, Math.ceil(totalText.split(' ').length / 200)); // Removed as requested

  return (
    <div className="blog-details-view">
      {/* ── Hero Section ── */}
      <header className="blog-hero">
        <motion.div
          className="hero-image"
          initial={{ opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.2 }}
        >
          <img src={blog.imageUrl} alt={blog.title} />
          <div className="hero-overlay"></div>
        </motion.div>

        <div className="hero-text">
          <Link to="/blogs" className="back-btn"><ArrowLeft size={16} /> Back to Blogs</Link>
          <motion.div
            className="hero-meta"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <span><Calendar size={14} /> {new Date(blog.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            {blog.title}
          </motion.h1>

        </div>
      </header>

      {/* ── Article Body ── */}
      <div className="blog-body-container">
        <motion.article
          className="blog-article"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          {/* New sections-based content */}
          {blog.sections && blog.sections.length > 0 && blog.sections.some(s => (s.subHeading || '').trim() || (s.passage || '').trim()) ? (
            blog.sections.map((section, idx) => (
              <motion.div
                key={idx}
                className={`blog-section ${section.sideImageUrl ? (idx % 2 === 0 ? 'has-side-img img-right' : 'has-side-img img-left') : ''}`}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: 0.1 * idx }}
              >
                {/* Text block */}
                <div className="section-text-block">
                  {section.subHeading && (
                    <h2 className="section-subheading">{section.subHeading}</h2>
                  )}
                  {section.passage && (
                    <div className="section-passage">
                      {section.passage.split('\n').map((para, pIdx) =>
                        para.trim() ? <p key={pIdx}>{para}</p> : null
                      )}
                    </div>
                  )}
                </div>

                {/* Side image */}
                {section.sideImageUrl && (
                  <div className="section-side-img">
                    <img src={section.sideImageUrl} alt={section.subHeading || `Section ${idx + 1}`} />
                  </div>
                )}
              </motion.div>
            ))
          ) : (
            /* Fallback: legacy plain content with robust field mapping */
            <div className="legacy-content">
              {(blog.content || blog.description || blog.body || blog.blogContent || '').split('\n').map((para, idx) =>
                para.trim() ? <p key={idx}>{para}</p> : null
              )}
            </div>
          )}
        </motion.article>
      </div>

      {/* ── Footer ── */}
      <footer className="blog-details-footer">
        <div className="footer-line"></div>
        <div className="next-steps">
          <h3>Enjoyed this story?</h3>
          <p>Share it with your friends who are planning their next stay.</p>
          <button className="share-btn" onClick={() => navigator.share?.({ title: blog.title, url: window.location.href })}>
            <Share2 size={18} /> Share Article
          </button>
        </div>
      </footer>
    </div>
  );
};

export default BlogDetails;
